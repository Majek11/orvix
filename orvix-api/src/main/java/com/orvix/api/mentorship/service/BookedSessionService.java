package com.orvix.api.mentorship.service;

import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.dto.BookedSessionResponse;
import com.orvix.api.mentorship.dto.CalendlyWebhookPayload;
import com.orvix.api.mentorship.dto.CreateBookingContextRequest;
import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.SessionStatus;
import com.orvix.api.mentorship.repository.BookedMentorSessionRepository;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class BookedSessionService {

    private static final Logger log = LoggerFactory.getLogger(BookedSessionService.class);

    private final BookedMentorSessionRepository sessionRepository;
    private final HumanMentorProfileRepository mentorProfileRepository;
    private final UserRepository userRepository;
    private final TimelineService timelineService;

    public BookedSessionService(BookedMentorSessionRepository sessionRepository,
                                HumanMentorProfileRepository mentorProfileRepository,
                                UserRepository userRepository,
                                TimelineService timelineService) {
        this.sessionRepository = sessionRepository;
        this.mentorProfileRepository = mentorProfileRepository;
        this.userRepository = userRepository;
        this.timelineService = timelineService;
    }

    @Transactional
    public BookedSessionResponse createSession(UUID engineerId, HumanMentorProfile mentor, CreateBookingContextRequest request) {
        OffsetDateTime start = request.scheduledStart() != null ? request.scheduledStart() : OffsetDateTime.now().plusDays(1);
        OffsetDateTime end = request.scheduledEnd() != null ? request.scheduledEnd() : start.plusMinutes(30);
        String tz = request.timezone() != null ? request.timezone() : "UTC";
        String extId = request.externalBookingId() != null ? request.externalBookingId() : "booking-" + UUID.randomUUID();
        String meetingUrl = request.meetingUrl() != null ? request.meetingUrl() : mentor.getCalendlyUrl();

        BookedMentorSession session = new BookedMentorSession(
                engineerId,
                mentor.getId(),
                "CALENDLY",
                extId,
                request.topic() != null ? request.topic() : "SYSTEM_DESIGN",
                request.context(),
                request.experienceId(),
                start,
                end,
                tz,
                meetingUrl,
                SessionStatus.SCHEDULED
        );

        BookedMentorSession saved = sessionRepository.save(session);

        try {
            timelineService.recordEvent(engineerId, "MENTOR_SESSION_CREATED", saved.getId());
        } catch (Exception e) {
            log.warn("Failed to log timeline event for mentor session: {}", e.getMessage());
        }

        return toResponse(saved, engineerId);
    }

    @Transactional(readOnly = true)
    public List<BookedSessionResponse> getEngineerSessions(UUID engineerId) {
        return sessionRepository.findByEngineerIdOrderByScheduledStartDesc(engineerId).stream()
                .map(s -> toResponse(s, engineerId))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public List<BookedSessionResponse> getMentorSessions(UUID mentorUserId) {
        HumanMentorProfile profile = mentorProfileRepository.findByUserId(mentorUserId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor profile not found."));

        return sessionRepository.findByMentorIdOrderByScheduledStartDesc(profile.getId()).stream()
                .map(s -> toResponse(s, mentorUserId))
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public BookedSessionResponse getSessionById(UUID currentUserId, UUID sessionId) {
        BookedMentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Mentorship session not found."));

        HumanMentorProfile mentor = mentorProfileRepository.findById(session.getMentorId()).orElse(null);
        UUID mentorUserId = mentor != null ? mentor.getUserId() : null;

        boolean isEngineer = currentUserId.equals(session.getEngineerId());
        boolean isMentor = mentorUserId != null && currentUserId.equals(mentorUserId);

        if (!isEngineer && !isMentor) {
            throw new SecurityException("You are not authorized to view this mentorship session.");
        }

        return toResponse(session, currentUserId);
    }

    @Transactional
    public void processWebhookBooking(CalendlyWebhookPayload payload) {
        if (payload == null || payload.payload() == null) return;
        CalendlyWebhookPayload.PayloadData data = payload.payload();

        String extId = data.uri() != null ? data.uri() : data.event();
        if (extId == null || extId.isBlank()) {
            extId = "event-" + UUID.randomUUID();
        }

        String eventType = payload.event();
        Optional<BookedMentorSession> existing = sessionRepository.findByExternalBookingId(extId);

        if ("invitee.canceled".equalsIgnoreCase(eventType) || "event.canceled".equalsIgnoreCase(eventType)) {
            existing.ifPresent(session -> {
                session.setStatus(SessionStatus.CANCELLED);
                session.setUpdatedAt(OffsetDateTime.now());
                sessionRepository.save(session);
                try {
                    timelineService.recordEvent(session.getEngineerId(), "MENTOR_SESSION_CANCELLED", session.getId());
                } catch (Exception ignored) {}
            });
            return;
        }

        OffsetDateTime start = parseTime(data.startTime(), OffsetDateTime.now().plusDays(1));
        OffsetDateTime end = parseTime(data.endTime(), start.plusMinutes(30));
        String tz = data.timezone() != null ? data.timezone() : "UTC";
        String joinUrl = data.location() != null ? data.location().joinUrl() : null;

        if (existing.isPresent()) {
            BookedMentorSession session = existing.get();
            session.setScheduledStart(start);
            session.setScheduledEnd(end);
            session.setTimezone(tz);
            if (joinUrl != null) session.setMeetingUrl(joinUrl);
            session.setStatus(SessionStatus.SCHEDULED);
            session.setUpdatedAt(OffsetDateTime.now());
            sessionRepository.save(session);
        } else {
            // Pick default first mentor / engineer if webhook is standalone
            List<HumanMentorProfile> mentors = mentorProfileRepository.findAvailableMentors();
            if (mentors.isEmpty()) return;

            HumanMentorProfile mentor = mentors.get(0);
            List<User> users = userRepository.findAll();
            if (users.isEmpty()) return;

            UUID engineerId = users.get(0).getId();

            BookedMentorSession session = new BookedMentorSession(
                    engineerId,
                    mentor.getId(),
                    "CALENDLY",
                    extId,
                    "SYSTEM_DESIGN",
                    "Scheduled via Calendly webhook.",
                    null,
                    start,
                    end,
                    tz,
                    joinUrl != null ? joinUrl : mentor.getCalendlyUrl(),
                    SessionStatus.SCHEDULED
            );
            BookedMentorSession saved = sessionRepository.save(session);
            try {
                timelineService.recordEvent(engineerId, "MENTOR_SESSION_CREATED", saved.getId());
            } catch (Exception ignored) {}
        }
    }

    private BookedSessionResponse toResponse(BookedMentorSession session, UUID currentUserId) {
        User engineer = userRepository.findById(session.getEngineerId()).orElse(null);
        String engineerName = engineer != null ? getUserName(engineer) : "Engineer";

        HumanMentorProfile mentorProfile = mentorProfileRepository.findById(session.getMentorId()).orElse(null);
        String mentorName = "Mentor";
        if (mentorProfile != null) {
            User mentorUser = userRepository.findById(mentorProfile.getUserId()).orElse(null);
            if (mentorUser != null) mentorName = getUserName(mentorUser);
        }

        return BookedSessionResponse.from(session, engineerName, mentorName, null, currentUserId);
    }

    private String getUserName(User user) {
        if (user.getFirstName() != null && !user.getFirstName().isBlank()) {
            return user.getFirstName() + (user.getLastName() != null ? " " + user.getLastName() : "");
        }
        return user.getEmail().split("@")[0];
    }

    private OffsetDateTime parseTime(String str, OffsetDateTime fallback) {
        if (str == null || str.isBlank()) return fallback;
        try {
            return OffsetDateTime.parse(str);
        } catch (Exception e) {
            return fallback;
        }
    }
}

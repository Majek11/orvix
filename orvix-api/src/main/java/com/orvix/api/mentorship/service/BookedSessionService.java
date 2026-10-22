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

import java.time.Duration;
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
    /** Null in unit tests that do not cover paid sessions. */
    private final com.orvix.api.billing.service.SessionPaymentService payments;

    @org.springframework.beans.factory.annotation.Autowired
    public BookedSessionService(BookedMentorSessionRepository sessionRepository,
                                HumanMentorProfileRepository mentorProfileRepository,
                                UserRepository userRepository,
                                TimelineService timelineService,
                                com.orvix.api.billing.service.SessionPaymentService payments) {
        this.sessionRepository = sessionRepository;
        this.mentorProfileRepository = mentorProfileRepository;
        this.userRepository = userRepository;
        this.timelineService = timelineService;
        this.payments = payments;
    }

    /** For tests of free sessions only. */
    public BookedSessionService(BookedMentorSessionRepository sessionRepository,
                                HumanMentorProfileRepository mentorProfileRepository,
                                UserRepository userRepository,
                                TimelineService timelineService) {
        this(sessionRepository, mentorProfileRepository, userRepository, timelineService, null);
    }

    /** Prefix of the external booking id while a session waits for its Calendly booking. */
    static final String REFERENCE_PREFIX = "orvix-ref:";
    static final Duration MIN_DURATION = Duration.ofMinutes(15);
    static final Duration MAX_DURATION = Duration.ofHours(3);

    @Transactional
    public BookedSessionResponse createSession(UUID engineerId, HumanMentorProfile mentor, CreateBookingContextRequest request) {
        OffsetDateTime start = request.scheduledStart();
        OffsetDateTime end = request.scheduledEnd();
        if (start == null || end == null) {
            throw new IllegalArgumentException("Choose the date and time you booked on the mentor's calendar.");
        }
        Duration length = Duration.between(start, end);
        if (length.compareTo(MIN_DURATION) < 0 || length.compareTo(MAX_DURATION) > 0) {
            throw new IllegalArgumentException("A session must last between 15 minutes and 3 hours.");
        }
        if (start.isBefore(OffsetDateTime.now().minusMinutes(5))) {
            throw new IllegalArgumentException("The session time is in the past.");
        }
        String tz = request.timezone() != null && !request.timezone().isBlank() ? request.timezone() : "UTC";
        // The external id is server-generated: either the client's random calendar reference (so the
        // signed webhook can match it) or a fresh id. Clients can no longer pick an arbitrary value.
        String extId = request.bookingReference() != null
                ? REFERENCE_PREFIX + request.bookingReference()
                : "booking-" + UUID.randomUUID();
        // The meeting link always comes from the mentor's own profile, never from the request body.
        String meetingUrl = mentor.getCalendlyUrl();

        // Serialise bookings per mentor, then check for clashes on both calendars.
        mentorProfileRepository.lockById(mentor.getId());
        if (sessionRepository.existsMentorOverlap(mentor.getId(), start, end)) {
            throw new IllegalStateException("This mentor already has a session at that time. Choose another slot.");
        }
        if (sessionRepository.existsEngineerOverlap(engineerId, start, end)) {
            throw new IllegalStateException("You already have a session at that time.");
        }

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

        boolean paid = mentor.isPaid() && payments != null;
        if (paid) {
            // Holds the slot while the engineer pays; recorded on their timeline once paid.
            payments.holdForPayment(session, mentor);
        }
        BookedMentorSession saved = sessionRepository.save(session);

        if (!paid) {
            try {
                timelineService.recordEvent(engineerId, "MENTOR_SESSION_CREATED", saved.getId());
            } catch (Exception e) {
                log.warn("Failed to log timeline event for mentor session: {}", e.getMessage());
            }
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

    /**
     * Applies a <b>signature-verified</b> Calendly event (see SchedulingWebhookController).
     *
     * <ul>
     *   <li>{@code invitee.created}: attaches the booking to the Orvix session whose reference the
     *       client put in the calendar link ({@code tracking.utm_content}), or reschedules the session
     *       already linked to this invitee.</li>
     *   <li>{@code invitee.canceled}: cancels the linked session.</li>
     * </ul>
     * Events that match no Orvix session are ignored. Sessions are never created from a webhook,
     * because the payload does not reliably identify the Orvix engineer or mentor.
     */
    @Transactional
    public void processWebhookBooking(CalendlyWebhookPayload payload) {
        if (payload == null || payload.payload() == null) return;
        CalendlyWebhookPayload.PayloadData data = payload.payload();
        String eventType = payload.event();
        String inviteeUri = data.uri();

        if ("invitee.canceled".equalsIgnoreCase(eventType)) {
            if (inviteeUri == null) return;
            sessionRepository.findByExternalBookingId(inviteeUri).ifPresent(session -> {
                session.setStatus(SessionStatus.CANCELLED);
                if (session.awaitingPayment()) session.setPaymentStatus(BookedMentorSession.PaymentStatus.EXPIRED);
                session.setUpdatedAt(OffsetDateTime.now());
                sessionRepository.save(session);
                // A paid session cancelled on Calendly (by either side) is refunded in full.
                if (payments != null && session.getPaymentStatus() == BookedMentorSession.PaymentStatus.PAID) {
                    payments.refundAfterCommit(session.getId());
                }
                try {
                    timelineService.recordEvent(session.getEngineerId(), "MENTOR_SESSION_CANCELLED", session.getId());
                } catch (Exception ignored) {}
            });
            return;
        }
        if (!"invitee.created".equalsIgnoreCase(eventType)) {
            log.info("Ignoring scheduling webhook event type {}", eventType);
            return;
        }

        Optional<BookedMentorSession> target = Optional.empty();
        String reference = data.tracking() != null ? data.tracking().utmContent() : null;
        if (reference != null) {
            try {
                target = sessionRepository.findByExternalBookingId(REFERENCE_PREFIX + UUID.fromString(reference.trim()));
            } catch (IllegalArgumentException notAUuid) {
                // Not an Orvix reference.
            }
        }
        if (target.isEmpty() && inviteeUri != null) {
            target = sessionRepository.findByExternalBookingId(inviteeUri);
        }
        if (target.isEmpty()) {
            log.info("Scheduling webhook matched no Orvix session; ignored.");
            return;
        }

        BookedMentorSession session = target.get();
        // A finished or cancelled session is never revived by a late booking event.
        if (session.getStatus() == SessionStatus.COMPLETED || session.getStatus() == SessionStatus.CANCELLED) return;

        CalendlyWebhookPayload.ScheduledEvent event = data.scheduledEvent();
        OffsetDateTime start = parseTime(event != null ? event.startTime() : null, parseTime(data.startTime(), null));
        OffsetDateTime end = parseTime(event != null ? event.endTime() : null, parseTime(data.endTime(), null));
        if (start != null && end != null && end.isAfter(start)) {
            session.setScheduledStart(start);
            session.setScheduledEnd(end);
        }
        if (data.timezone() != null) session.setTimezone(data.timezone());
        String joinUrl = event != null && event.location() != null ? event.location().joinUrl()
                : data.location() != null ? data.location().joinUrl() : null;
        if (joinUrl != null && joinUrl.startsWith("https://")) session.setMeetingUrl(joinUrl);
        if (inviteeUri != null) session.setExternalBookingId(inviteeUri);
        // Calendly confirms the time, not the payment: a booking awaiting payment stays PENDING.
        if (!session.awaitingPayment()) session.setStatus(SessionStatus.SCHEDULED);
        session.setUpdatedAt(OffsetDateTime.now());
        sessionRepository.save(session);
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

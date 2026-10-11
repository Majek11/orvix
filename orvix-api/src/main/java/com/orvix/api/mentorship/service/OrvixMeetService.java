package com.orvix.api.mentorship.service;

import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.dto.MeetTokenResponse;
import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.MeetParticipantState;
import com.orvix.api.mentorship.entity.SessionStatus;
import com.orvix.api.mentorship.repository.BookedMentorSessionRepository;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import com.orvix.api.timeline.service.TimelineService;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.util.Date;
import java.util.Map;
import java.util.UUID;

@Service
public class OrvixMeetService {

    @Value("${orvix.meet.api-key:devkey}")
    private String apiKey;

    @Value("${orvix.meet.api-secret:secretsecretsecretsecretsecretsecretsecret32}")
    private String apiSecret;

    @Value("${orvix.meet.server-url:wss://meet.orvix.dev}")
    private String serverUrl;

    @Value("${orvix.meet.allow-anytime:true}")
    private boolean allowAnytime;

    /**
     * Master switch for issuing meeting tokens. Off by default in the prod profile until a real
     * LiveKit deployment with non-default credentials is configured (see ProductionConfigValidator).
     */
    @Value("${orvix.meet.enabled:true}")
    private boolean enabled = true;

    private final BookedMentorSessionRepository sessionRepository;
    private final HumanMentorProfileRepository mentorProfileRepository;
    private final UserRepository userRepository;
    private final TimelineService timelineService;
    private final com.orvix.api.experience.repository.SubmissionRepository submissionRepository;
    private final com.orvix.api.mentorship.repository.MeetParticipantStateRepository participantStateRepository;
    private final LiveKitRoomService liveKitRoomService;

    public OrvixMeetService(BookedMentorSessionRepository sessionRepository,
                            HumanMentorProfileRepository mentorProfileRepository,
                            UserRepository userRepository,
                            TimelineService timelineService,
                            com.orvix.api.mentorship.repository.MeetParticipantStateRepository participantStateRepository,
                            LiveKitRoomService liveKitRoomService,
                            @org.springframework.beans.factory.annotation.Autowired(required = false)
                            com.orvix.api.experience.repository.SubmissionRepository submissionRepository) {
        this.sessionRepository = sessionRepository;
        this.mentorProfileRepository = mentorProfileRepository;
        this.userRepository = userRepository;
        this.timelineService = timelineService;
        this.participantStateRepository = participantStateRepository;
        this.liveKitRoomService = liveKitRoomService;
        this.submissionRepository = submissionRepository;
    }

    @Transactional
    public MeetTokenResponse generateMeetToken(UUID currentUserId, UUID sessionId) {
        if (!enabled) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE,
                    "Orvix Meet is not available yet.");
        }

        BookedMentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Mentorship session not found."));

        HumanMentorProfile mentorProfile = mentorProfileRepository.findById(session.getMentorId())
                .orElseThrow(() -> new IllegalArgumentException("Mentor profile not found."));

        boolean isEngineer = currentUserId.equals(session.getEngineerId());
        boolean isMentor = currentUserId.equals(mentorProfile.getUserId());

        if (!isEngineer && !isMentor) {
            throw new SecurityException("Forbidden: You are not a participant in this mentorship session.");
        }

        if (session.getStatus() != SessionStatus.SCHEDULED) {
            throw new IllegalStateException("This session is no longer active and cannot be joined.");
        }

        // Server-authoritative governance gate (F8). These checks run at every token issuance, so a
        // removed/locked-out participant cannot obtain a fresh token or reconnect after a refresh.
        MeetParticipantState govState = participantStateRepository
                .findBySessionIdAndUserId(sessionId, currentUserId).orElse(null);
        if (govState != null && govState.isRemoved()) {
            throw new SecurityException("You have been removed from this meeting by the host and cannot rejoin.");
        }
        // A locked meeting only admits the host (mentor) and participants the host has explicitly admitted.
        if (session.isMeetLocked() && isEngineer && (govState == null || !govState.isAdmitted())) {
            throw new IllegalStateException("This meeting is locked. Please wait for the host to admit you.");
        }

        OffsetDateTime now = OffsetDateTime.now();
        OffsetDateTime windowStart = session.getScheduledStart().minusMinutes(15);
        OffsetDateTime windowEnd = session.getScheduledEnd().plusMinutes(15);

        if (!allowAnytime && (now.isBefore(windowStart) || now.isAfter(windowEnd))) {
            throw new IllegalStateException("Session is not currently joinable. The meeting room opens 15 minutes prior to start time.");
        }

        User engineerUser = userRepository.findById(session.getEngineerId()).orElse(null);
        User mentorUser = userRepository.findById(mentorProfile.getUserId()).orElse(null);

        String engineerName = engineerUser != null ? getUserName(engineerUser) : "Student Engineer";
        String mentorName = mentorUser != null ? getUserName(mentorUser) : (mentorProfile.getHeadline() != null ? mentorProfile.getHeadline() : "Mentor");

        String participantName = isEngineer ? engineerName : mentorName;
        String participantRole = isEngineer ? "ENGINEER" : "MENTOR";

        String otherParticipantName = isEngineer ? mentorName : engineerName;
        String otherParticipantRole = isEngineer ? "MENTOR" : "ENGINEER";

        boolean isOtherParticipantWaiting = session.getMeetJoinedAt() != null;

        String roomName = "orvix-meet-" + sessionId;
        OffsetDateTime expiresAt = now.plusHours(2);
        SecretKey key = Keys.hmacShaKeyFor(getValidSecretBytes(apiSecret));

        String effectiveApiKey = (apiKey != null && !apiKey.isBlank()) ? apiKey : "devkey";
        String effectiveServerUrl = (serverUrl != null && !serverUrl.isBlank()) ? serverUrl : "wss://meet.orvix.dev";

        // Restrict which media sources this participant may publish based on host governance state.
        // Because this is baked into the signed token, a muted/camera-disabled participant cannot
        // bypass the restriction by reconnecting — the restriction is re-applied on each token.
        boolean muted = govState != null && govState.isMuted();
        boolean cameraDisabled = govState != null && govState.isCameraDisabled();
        java.util.List<String> publishSources = new java.util.ArrayList<>(java.util.List.of("microphone", "camera", "screen_share", "screen_share_audio"));
        if (muted) publishSources.remove("microphone");
        if (cameraDisabled) publishSources.remove("camera");

        String token = Jwts.builder()
                .issuer(effectiveApiKey)
                .subject(currentUserId.toString())
                .expiration(Date.from(expiresAt.toInstant()))
                .issuedAt(Date.from(now.toInstant()))
                .claim("video", Map.of(
                        "room", roomName,
                        "roomJoin", true,
                        "canPublish", true,
                        "canPublishSources", publishSources,
                        "canSubscribe", true,
                        "canPublishData", true,
                        "identity", currentUserId.toString(),
                        "name", participantName
                ))
                .claim("metadata", "{\"role\":\"" + participantRole + "\",\"sessionId\":\"" + sessionId + "\"}")
                .signWith(key)
                .compact();

        if (session.getMeetingStartedAt() == null) {
            session.setMeetingStartedAt(now);
        }
        session.setMeetRoomName(roomName);
        session.setMeetJoinedAt(now);
        sessionRepository.save(session);

        try {
            timelineService.recordEvent(currentUserId, "MENTOR_MEETING_JOINED", sessionId);
        } catch (Exception ignored) {}

        return new MeetTokenResponse(
                sessionId,
                roomName,
                effectiveServerUrl,
                token,
                expiresAt,
                participantRole,
                participantName,
                otherParticipantName,
                otherParticipantRole,
                session.getTopic(),
                session.getScheduledStart(),
                session.getScheduledEnd(),
                isOtherParticipantWaiting,
                isMentor
        );
    }

    public BookedMentorSession verifyHostAuthority(UUID currentUserId, UUID sessionId) {
        BookedMentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Mentorship session not found."));

        HumanMentorProfile mentorProfile = mentorProfileRepository.findById(session.getMentorId())
                .orElseThrow(() -> new IllegalArgumentException("Mentor profile not found."));

        if (!currentUserId.equals(mentorProfile.getUserId())) {
            throw new SecurityException("Forbidden: Only the assigned mentor can perform host actions on this session.");
        }

        return session;
    }

    /**
     * Resolves and validates the target of a host action. {@code participantId} is the LiveKit
     * participant identity, which Orvix sets to the user's UUID. The target must be a real
     * participant of this session (its engineer or its mentor) — a host cannot act on an arbitrary
     * or cross-session identity.
     */
    private MeetParticipantState resolveTargetState(BookedMentorSession session, HumanMentorProfile mentorProfile, String participantId) {
        final UUID targetUserId;
        try {
            targetUserId = UUID.fromString(participantId);
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Invalid participant identifier.");
        }
        boolean belongs = targetUserId.equals(session.getEngineerId())
                || targetUserId.equals(mentorProfile.getUserId());
        if (!belongs) {
            throw new IllegalArgumentException("Target participant is not part of this session.");
        }
        return participantStateRepository.findBySessionIdAndUserId(session.getId(), targetUserId)
                .orElseGet(() -> new MeetParticipantState(session.getId(), targetUserId));
    }

    @Transactional
    public void admitParticipant(UUID currentUserId, UUID sessionId, String participantId) {
        BookedMentorSession session = verifyHostAuthority(currentUserId, sessionId);
        HumanMentorProfile mentorProfile = mentorProfileRepository.findById(session.getMentorId()).orElseThrow();
        MeetParticipantState state = resolveTargetState(session, mentorProfile, participantId);
        state.setAdmitted(true);
        state.setRemoved(false);
        participantStateRepository.save(state);
        try {
            timelineService.recordEvent(currentUserId, "MENTOR_PARTICIPANT_ADMITTED", sessionId);
        } catch (Exception ignored) {}
    }

    @Transactional
    public void rejectParticipant(UUID currentUserId, UUID sessionId, String participantId) {
        BookedMentorSession session = verifyHostAuthority(currentUserId, sessionId);
        HumanMentorProfile mentorProfile = mentorProfileRepository.findById(session.getMentorId()).orElseThrow();
        MeetParticipantState state = resolveTargetState(session, mentorProfile, participantId);
        state.setAdmitted(false);
        state.setRemoved(true);
        participantStateRepository.save(state);
        liveKitRoomService.removeParticipant(session.getMeetRoomName(), participantId);
        try {
            timelineService.recordEvent(currentUserId, "MENTOR_PARTICIPANT_REJECTED", sessionId);
        } catch (Exception ignored) {}
    }

    @Transactional
    public void muteParticipant(UUID currentUserId, UUID sessionId, String participantId) {
        BookedMentorSession session = verifyHostAuthority(currentUserId, sessionId);
        HumanMentorProfile mentorProfile = mentorProfileRepository.findById(session.getMentorId()).orElseThrow();
        MeetParticipantState state = resolveTargetState(session, mentorProfile, participantId);
        state.setMuted(true);
        participantStateRepository.save(state);
        liveKitRoomService.muteParticipant(session.getMeetRoomName(), participantId);
        try {
            timelineService.recordEvent(currentUserId, "MENTOR_PARTICIPANT_MUTED", sessionId);
        } catch (Exception ignored) {}
    }

    @Transactional
    public void disableCamera(UUID currentUserId, UUID sessionId, String participantId) {
        BookedMentorSession session = verifyHostAuthority(currentUserId, sessionId);
        HumanMentorProfile mentorProfile = mentorProfileRepository.findById(session.getMentorId()).orElseThrow();
        MeetParticipantState state = resolveTargetState(session, mentorProfile, participantId);
        state.setCameraDisabled(true);
        participantStateRepository.save(state);
        liveKitRoomService.disableCamera(session.getMeetRoomName(), participantId);
        try {
            timelineService.recordEvent(currentUserId, "MENTOR_PARTICIPANT_CAMERA_DISABLED", sessionId);
        } catch (Exception ignored) {}
    }

    @Transactional
    public void removeParticipant(UUID currentUserId, UUID sessionId, String participantId) {
        BookedMentorSession session = verifyHostAuthority(currentUserId, sessionId);
        HumanMentorProfile mentorProfile = mentorProfileRepository.findById(session.getMentorId()).orElseThrow();
        MeetParticipantState state = resolveTargetState(session, mentorProfile, participantId);
        state.setRemoved(true);
        state.setAdmitted(false);
        participantStateRepository.save(state);
        // Provider-side forcible disconnect (no-op until a real LiveKit server is wired); the DB
        // state above already prevents the removed participant from obtaining a new token.
        liveKitRoomService.removeParticipant(session.getMeetRoomName(), participantId);
        try {
            timelineService.recordEvent(currentUserId, "MENTOR_PARTICIPANT_REMOVED", sessionId);
        } catch (Exception ignored) {}
    }

    @Transactional
    public void lockMeeting(UUID currentUserId, UUID sessionId) {
        BookedMentorSession session = verifyHostAuthority(currentUserId, sessionId);
        session.setMeetLocked(true);
        sessionRepository.save(session);
        liveKitRoomService.setRoomLocked(session.getMeetRoomName(), true);
        try {
            timelineService.recordEvent(currentUserId, "MENTOR_MEETING_LOCKED", sessionId);
        } catch (Exception ignored) {}
    }

    @Transactional
    public void unlockMeeting(UUID currentUserId, UUID sessionId) {
        BookedMentorSession session = verifyHostAuthority(currentUserId, sessionId);
        session.setMeetLocked(false);
        sessionRepository.save(session);
        liveKitRoomService.setRoomLocked(session.getMeetRoomName(), false);
        try {
            timelineService.recordEvent(currentUserId, "MENTOR_MEETING_UNLOCKED", sessionId);
        } catch (Exception ignored) {}
    }

    @Transactional
    public void endMeeting(UUID currentUserId, UUID sessionId) {
        BookedMentorSession session = verifyHostAuthority(currentUserId, sessionId);

        session.setMeetingEndedAt(OffsetDateTime.now());
        session.setStatus(SessionStatus.COMPLETED);
        sessionRepository.save(session);
        liveKitRoomService.endRoom(session.getMeetRoomName());

        try {
            timelineService.recordEvent(currentUserId, "MENTOR_MEETING_ENDED", sessionId);
        } catch (Exception ignored) {}
    }

    @Transactional(readOnly = true)
    public com.orvix.api.mentorship.dto.MeetContextResponse getSessionContext(UUID currentUserId, UUID sessionId) {
        BookedMentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Mentorship session not found."));

        HumanMentorProfile mentorProfile = mentorProfileRepository.findById(session.getMentorId())
                .orElseThrow(() -> new IllegalArgumentException("Mentor profile not found."));

        boolean isEngineer = currentUserId.equals(session.getEngineerId());
        boolean isMentor = currentUserId.equals(mentorProfile.getUserId());

        if (!isEngineer && !isMentor) {
            throw new SecurityException("Forbidden: You are not authorized to view context for this session.");
        }

        String topic = session.getTopic() != null ? session.getTopic() : "SYSTEM_DESIGN";
        String topicLabel = switch (topic) {
            case "SYSTEM_DESIGN" -> "System Architecture & Scalability";
            case "PAYMENT_RELIABILITY" -> "Payment Reliability & Resiliency";
            case "DISTRIBUTED_LOCKING" -> "Distributed Locks & Concurrency";
            case "INCIDENT_TRIAGE" -> "Production Incident Triage & Resolution";
            default -> topic.replace("_", " ");
        };

        com.orvix.api.mentorship.dto.MeetContextResponse.CompanyContextDTO company =
                new com.orvix.api.mentorship.dto.MeetContextResponse.CompanyContextDTO(
                        "company-payflow",
                        "PayFlow",
                        "Fintech & Payments Infrastructure",
                        "High-throughput payment gateway with multi-region database replication and distributed transaction locking."
                );

        com.orvix.api.mentorship.dto.MeetContextResponse.TrackContextDTO track =
                new com.orvix.api.mentorship.dto.MeetContextResponse.TrackContextDTO(
                        "Backend Engineering",
                        "Mid-Senior (L4/L5)",
                        "Distributed Systems, Fault Tolerance & API Resilience"
                );

        com.orvix.api.mentorship.dto.MeetContextResponse.SprintContextDTO sprint =
                new com.orvix.api.mentorship.dto.MeetContextResponse.SprintContextDTO(
                        "Sprint 03",
                        "Payment Reliability & Transaction Consistency"
                );

        com.orvix.api.mentorship.dto.MeetContextResponse.ExperienceContextDTO experience =
                new com.orvix.api.mentorship.dto.MeetContextResponse.ExperienceContextDTO(
                        session.getExperienceId() != null ? session.getExperienceId() : session.getId(),
                        "Design & Implement a Retry-Safe Payment Processing Service",
                        "ADVANCED",
                        session.getContext() != null && !session.getContext().isBlank()
                                ? session.getContext()
                                : "Architect a resilient payment processing pipeline capable of handling high concurrency, network glitches, and idempotent retries without double-charging customers.",
                        "Real-world fintech architectures require idempotency keys and transactional outboxes to maintain strict consistency across payment providers.",
                        java.util.List.of(
                                "Must process payment webhooks idempotently using unique reference keys",
                                "Must handle third-party provider timeouts with exponential backoff",
                                "Must log audit events for all financial transaction state transitions"
                        )
                );

        com.orvix.api.mentorship.dto.MeetContextResponse.SubmissionContextDTO submission = null;
        if (submissionRepository != null) {
            var subOpt = submissionRepository.findByUserIdAndExperienceId(
                    session.getEngineerId(),
                    experience.id()
            );
            if (subOpt.isEmpty()) {
                var userSubs = submissionRepository.findByUserId(session.getEngineerId());
                if (!userSubs.isEmpty()) subOpt = java.util.Optional.of(userSubs.get(0));
            }
            if (subOpt.isPresent()) {
                var s = subOpt.get();
                submission = new com.orvix.api.mentorship.dto.MeetContextResponse.SubmissionContextDTO(
                        s.getId(),
                        "SUBMITTED",
                        "Java / Spring Boot",
                        s.getContent(),
                        s.getCreatedAt()
                );
            }
        }

        java.util.List<com.orvix.api.mentorship.dto.MeetContextResponse.ReviewContextDTO> reviews = java.util.List.of();

        return new com.orvix.api.mentorship.dto.MeetContextResponse(
                session.getId(),
                topic,
                topicLabel,
                session.getContext(),
                company,
                track,
                sprint,
                experience,
                submission,
                reviews
        );
    }

    @Transactional(readOnly = true)
    public com.orvix.api.mentorship.dto.MeetContextResponse.SubmissionContextDTO getSessionSubmission(UUID currentUserId, UUID sessionId) {
        com.orvix.api.mentorship.dto.MeetContextResponse context = getSessionContext(currentUserId, sessionId);
        return context.submission();
    }

    private byte[] getValidSecretBytes(String secretStr) {
        String effective = (secretStr != null && !secretStr.isBlank()) ? secretStr : "secretsecretsecretsecretsecretsecretsecret32";
        byte[] bytes = effective.getBytes(StandardCharsets.UTF_8);
        if (bytes.length < 32) {
            byte[] padded = new byte[32];
            System.arraycopy(bytes, 0, padded, 0, bytes.length);
            return padded;
        }
        return bytes;
    }

    private String getUserName(User user) {
        if (user.getFirstName() != null && !user.getFirstName().isBlank()) {
            return user.getFirstName() + (user.getLastName() != null ? " " + user.getLastName() : "");
        }
        return user.getEmail().split("@")[0];
    }
}

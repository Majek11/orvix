package com.orvix.api.mentorship.service;

import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.repository.SubmissionRepository;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.dto.MeetContextResponse;
import com.orvix.api.mentorship.dto.MeetHostActionResponse;
import com.orvix.api.mentorship.dto.MeetJoinInfoResponse;
import com.orvix.api.mentorship.dto.MeetStateResponse;
import com.orvix.api.mentorship.dto.MeetTokenResponse;
import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.MeetParticipantState;
import com.orvix.api.mentorship.entity.SessionStatus;
import com.orvix.api.mentorship.repository.BookedMentorSessionRepository;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import com.orvix.api.mentorship.repository.MeetParticipantStateRepository;
import com.orvix.api.review.entity.Review;
import com.orvix.api.review.repository.ReviewRepository;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Orvix Meet: who may join a mentorship call, with what media, and what the host can do.
 *
 * <p><b>Enforcement model.</b> The database is authoritative. Every decision (removed, locked,
 * admitted, muted, camera disabled, ended) is persisted first and then:
 * <ol>
 *   <li>checked at every token issuance, so it holds for new joins and reconnects;</li>
 *   <li>pushed to the media server for participants who are already connected
 *       ({@link LiveKitRoomService}): disconnect with token revocation, publish-permission
 *       update, room deletion;</li>
 *   <li>re-checked when the provider reports a join (signed webhook), which evicts anyone who
 *       connects with a stale token after a removal, a lock or the end of the session.</li>
 * </ol>
 * Provider calls run <em>after</em> the database transaction commits, so a slow or failing media
 * server never rolls back a host decision; the response says whether it was applied live.
 *
 * <p>Tokens are short-lived ({@code orvix.meet.token-ttl}, default 10 minutes). LiveKit refreshes
 * the token of a connected participant itself, so the TTL only limits how long a token can be used
 * to <em>start</em> a connection.
 */
@Service
public class OrvixMeetService {

    private static final Logger log = LoggerFactory.getLogger(OrvixMeetService.class);

    static final String ROOM_PREFIX = "orvix-meet-";
    static final List<String> ALL_SOURCES = List.of("microphone", "camera", "screen_share", "screen_share_audio");
    /** A waiting engineer polls every few seconds; older requests no longer count as waiting. */
    static final Duration WAITING_FRESHNESS = Duration.ofSeconds(30);
    static final Duration JOIN_WINDOW = Duration.ofMinutes(15);

    @Value("${orvix.meet.allow-anytime:true}")
    private boolean allowAnytime;

    /** Master switch. Off in prod until a real provider is configured (see ProductionConfigValidator). */
    @Value("${orvix.meet.enabled:true}")
    private boolean enabled = true;

    @Value("${orvix.meet.token-ttl:10m}")
    private Duration tokenTtl = Duration.ofMinutes(10);

    private final BookedMentorSessionRepository sessionRepository;
    private final HumanMentorProfileRepository mentorProfileRepository;
    private final UserRepository userRepository;
    private final TimelineService timelineService;
    private final MeetParticipantStateRepository participantStateRepository;
    private final LiveKitRoomService provider;
    private final TransactionTemplate tx;
    private final SubmissionRepository submissionRepository;
    private final ExperienceRepository experienceRepository;
    private final ReviewRepository reviewRepository;
    private final CompanyEnrollmentRepository enrollmentRepository;
    private final CompanyRepository companyRepository;

    public OrvixMeetService(BookedMentorSessionRepository sessionRepository,
                            HumanMentorProfileRepository mentorProfileRepository,
                            UserRepository userRepository,
                            TimelineService timelineService,
                            MeetParticipantStateRepository participantStateRepository,
                            LiveKitRoomService provider,
                            TransactionTemplate tx,
                            @Autowired(required = false) SubmissionRepository submissionRepository,
                            @Autowired(required = false) ExperienceRepository experienceRepository,
                            @Autowired(required = false) ReviewRepository reviewRepository,
                            @Autowired(required = false) CompanyEnrollmentRepository enrollmentRepository,
                            @Autowired(required = false) CompanyRepository companyRepository) {
        this.sessionRepository = sessionRepository;
        this.mentorProfileRepository = mentorProfileRepository;
        this.userRepository = userRepository;
        this.timelineService = timelineService;
        this.participantStateRepository = participantStateRepository;
        this.provider = provider;
        this.tx = tx;
        this.submissionRepository = submissionRepository;
        this.experienceRepository = experienceRepository;
        this.reviewRepository = reviewRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.companyRepository = companyRepository;
    }

    public static String roomNameFor(UUID sessionId) {
        return ROOM_PREFIX + sessionId;
    }

    // ─── Participant resolution ────────────────────────────────────────────────

    /** The session, its mentor, and which side the caller is on. */
    private record Seat(BookedMentorSession session, HumanMentorProfile mentor, boolean isEngineer, boolean isMentor) {
        UUID mentorUserId() { return mentor.getUserId(); }
    }

    private Seat seat(UUID currentUserId, UUID sessionId) {
        BookedMentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Mentorship session not found."));
        HumanMentorProfile mentor = mentorProfileRepository.findById(session.getMentorId())
                .orElseThrow(() -> new IllegalArgumentException("Mentor profile not found."));
        return new Seat(session, mentor,
                currentUserId.equals(session.getEngineerId()),
                currentUserId.equals(mentor.getUserId()));
    }

    private Seat participantSeat(UUID currentUserId, UUID sessionId) {
        Seat seat = seat(currentUserId, sessionId);
        if (!seat.isEngineer() && !seat.isMentor()) {
            throw new SecurityException("Forbidden: You are not a participant in this mentorship session.");
        }
        return seat;
    }

    public BookedMentorSession verifyHostAuthority(UUID currentUserId, UUID sessionId) {
        Seat seat = seat(currentUserId, sessionId);
        if (!seat.isMentor()) {
            throw new SecurityException("Forbidden: Only the assigned mentor can perform host actions on this session.");
        }
        return seat.session();
    }

    private Optional<MeetParticipantState> stateOf(UUID sessionId, UUID userId) {
        return participantStateRepository.findBySessionIdAndUserId(sessionId, userId);
    }

    private boolean isWaiting(MeetParticipantState s) {
        return s != null && !s.isAdmitted() && !s.isRemoved() && s.getWaitingSince() != null
                && s.getWaitingSince().isAfter(OffsetDateTime.now().minus(WAITING_FRESHNESS));
    }

    static List<String> publishSourcesFor(MeetParticipantState state) {
        List<String> sources = new ArrayList<>(ALL_SOURCES);
        if (state != null && state.isMuted()) sources.remove("microphone");
        if (state != null && state.isCameraDisabled()) sources.remove("camera");
        return sources;
    }

    private String mediaUnavailableReason() {
        if (!enabled) return "Orvix Meet is not available yet.";
        if (!provider.isProviderEnabled()) return NoopLiveKitRoomService.UNAVAILABLE;
        return null;
    }

    private OffsetDateTime joinOpensAt(BookedMentorSession session) {
        return session.getScheduledStart().minus(JOIN_WINDOW);
    }

    private boolean withinJoinWindow(BookedMentorSession session) {
        if (allowAnytime) return true;
        OffsetDateTime now = OffsetDateTime.now();
        return !now.isBefore(joinOpensAt(session)) && !now.isAfter(session.getScheduledEnd().plus(JOIN_WINDOW));
    }

    // ─── Lobby ────────────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public MeetJoinInfoResponse getJoinInfo(UUID currentUserId, UUID sessionId) {
        Seat seat = participantSeat(currentUserId, sessionId);
        BookedMentorSession session = seat.session();
        MeetParticipantState own = stateOf(sessionId, currentUserId).orElse(null);

        String admission;
        if (session.getStatus() != SessionStatus.SCHEDULED) admission = "ENDED";
        else if (own != null && own.isRemoved()) admission = "REMOVED";
        else if (!withinJoinWindow(session)) admission = "NOT_YET_OPEN";
        else if (seat.isEngineer() && session.isMeetLocked() && (own == null || !own.isAdmitted())) admission = "WAITING_FOR_HOST";
        else admission = "OPEN";

        String reason = mediaUnavailableReason();
        UUID otherId = seat.isEngineer() ? seat.mentorUserId() : session.getEngineerId();
        Boolean otherPresent = null;
        if (reason == null && session.getStatus() == SessionStatus.SCHEDULED) {
            try {
                otherPresent = provider.listParticipantIdentities(roomNameFor(sessionId)).contains(otherId.toString());
            } catch (MeetProviderException e) {
                otherPresent = null; // unknown, not "absent"
            }
        }

        Names names = names(seat);
        return new MeetJoinInfoResponse(
                sessionId,
                session.getStatus().name(),
                session.getTopic(),
                session.getScheduledStart(),
                session.getScheduledEnd(),
                joinOpensAt(session),
                seat.isMentor(),
                seat.isEngineer() ? "ENGINEER" : "MENTOR",
                seat.isEngineer() ? names.engineer() : names.mentor(),
                currentUserId.toString(),
                seat.isEngineer() ? names.mentor() : names.engineer(),
                seat.isEngineer() ? "MENTOR" : "ENGINEER",
                otherId.toString(),
                session.isMeetLocked(),
                reason == null,
                provider.providerName(),
                reason,
                admission,
                otherPresent);
    }

    // ─── Token issuance ───────────────────────────────────────────────────────

    public MeetTokenResponse generateMeetToken(UUID currentUserId, UUID sessionId) {
        if (!enabled) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Orvix Meet is not available yet.");
        }
        if (!provider.isProviderEnabled()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, NoopLiveKitRoomService.UNAVAILABLE);
        }

        // Decide (and record the knock / the meeting start) in one short transaction.
        record Decision(Seat seat, MeetParticipantState state, boolean admitted) {}
        Decision decision = tx.execute(status -> {
            Seat seat = participantSeat(currentUserId, sessionId);
            BookedMentorSession session = seat.session();
            if (session.getStatus() != SessionStatus.SCHEDULED) {
                throw new IllegalStateException("This session is no longer active and cannot be joined.");
            }
            MeetParticipantState state = stateOf(sessionId, currentUserId).orElse(null);
            if (state != null && state.isRemoved()) {
                throw new SecurityException("You have been removed from this meeting by the host and cannot rejoin.");
            }
            if (!withinJoinWindow(session)) {
                throw new IllegalStateException("Session is not currently joinable. The meeting room opens 15 minutes prior to start time.");
            }
            // A locked meeting admits the host and engineers the host has explicitly admitted.
            if (seat.isEngineer() && session.isMeetLocked() && (state == null || !state.isAdmitted())) {
                MeetParticipantState knock = state != null ? state : new MeetParticipantState(sessionId, currentUserId);
                knock.setWaitingSince(OffsetDateTime.now());
                participantStateRepository.save(knock);
                return new Decision(seat, knock, false);
            }
            if (session.getMeetingStartedAt() == null || session.getMeetRoomName() == null) {
                // Version-neutral: joining must never conflict with a host locking or ending the meeting.
                sessionRepository.markMeetingOpened(sessionId, roomNameFor(sessionId), OffsetDateTime.now());
            }
            return new Decision(seat, state, true);
        });

        Seat seat = decision.seat();
        BookedMentorSession session = seat.session();
        Names names = names(seat);
        String role = seat.isEngineer() ? "ENGINEER" : "MENTOR";
        String name = seat.isEngineer() ? names.engineer() : names.mentor();
        UUID otherId = seat.isEngineer() ? seat.mentorUserId() : session.getEngineerId();
        String roomName = roomNameFor(sessionId);
        List<String> sources = publishSourcesFor(decision.state());

        if (!decision.admitted()) {
            return new MeetTokenResponse(sessionId, "WAITING_FOR_HOST", roomName, null, null, null,
                    role, name, currentUserId.toString(),
                    seat.isEngineer() ? names.mentor() : names.engineer(), seat.isEngineer() ? "MENTOR" : "ENGINEER",
                    otherId.toString(), session.getTopic(), session.getScheduledStart(), session.getScheduledEnd(),
                    seat.isMentor(), sources);
        }

        // Provider work happens outside the transaction.
        OffsetDateTime expiresAt = OffsetDateTime.now().plus(tokenTtl);
        String metadata = "{\"role\":\"" + role + "\",\"sessionId\":\"" + sessionId + "\"}";
        provider.ensureRoom(roomName);
        String token = provider.createParticipantToken(roomName, currentUserId.toString(), name, metadata, sources, tokenTtl);

        safeTimeline(currentUserId, "MENTOR_MEETING_JOINED", sessionId);

        return new MeetTokenResponse(sessionId, "ADMITTED", roomName, provider.clientUrl(), token, expiresAt,
                role, name, currentUserId.toString(),
                seat.isEngineer() ? names.mentor() : names.engineer(), seat.isEngineer() ? "MENTOR" : "ENGINEER",
                otherId.toString(), session.getTopic(), session.getScheduledStart(), session.getScheduledEnd(),
                seat.isMentor(), sources);
    }

    // ─── Host controls ────────────────────────────────────────────────────────

    /**
     * Host actions target the engineer only. The mentor cannot remove or restrict themselves, and
     * cannot act on an arbitrary or cross-session identity.
     */
    private UUID resolveTarget(BookedMentorSession session, String participantId) {
        final UUID target;
        try {
            target = UUID.fromString(participantId);
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new IllegalArgumentException("Invalid participant identifier.");
        }
        if (!target.equals(session.getEngineerId())) {
            throw new IllegalArgumentException("Target participant is not part of this session.");
        }
        return target;
    }

    private interface StateChange { void apply(MeetParticipantState state); }

    /** Verifies host authority, applies the change to the target's state, and commits. */
    private BookedMentorSession changeTargetState(UUID hostId, UUID sessionId, String participantId,
                                                  String timelineEvent, StateChange change) {
        BookedMentorSession session = tx.execute(status -> {
            BookedMentorSession s = verifyHostAuthority(hostId, sessionId);
            requireActive(s);
            UUID target = resolveTarget(s, participantId);
            MeetParticipantState state = stateOf(sessionId, target).orElseGet(() -> new MeetParticipantState(sessionId, target));
            change.apply(state);
            participantStateRepository.save(state);
            return s;
        });
        safeTimeline(hostId, timelineEvent, sessionId);
        return session;
    }

    private static void requireActive(BookedMentorSession session) {
        if (session.getStatus() != SessionStatus.SCHEDULED) {
            throw new IllegalStateException("This meeting has ended.");
        }
    }

    private interface ProviderCall { void run(); }

    /** Runs a provider call after commit and reports honestly whether it was applied live. */
    private MeetHostActionResponse pushToProvider(String action, String appliedMessage, String savedOnlyMessage, ProviderCall call) {
        if (!provider.isProviderEnabled()) {
            return new MeetHostActionResponse(action, true, false, savedOnlyMessage + " (no media provider is configured).");
        }
        try {
            call.run();
            return new MeetHostActionResponse(action, true, true, appliedMessage);
        } catch (MeetProviderException e) {
            log.warn("[Meet] {} saved but not applied live: {}", action, e.getMessage());
            return new MeetHostActionResponse(action, true, false,
                    savedOnlyMessage + ", but the meeting server could not be updated right now. It applies when they next connect.");
        }
    }

    public MeetHostActionResponse admitParticipant(UUID hostId, UUID sessionId, String participantId) {
        changeTargetState(hostId, sessionId, participantId, "MENTOR_PARTICIPANT_ADMITTED", s -> {
            s.setAdmitted(true);
            s.setRemoved(false);
            s.setWaitingSince(null);
        });
        // Nothing to push: the waiting engineer receives a token on their next request.
        return new MeetHostActionResponse("ADMIT", true, true, "Admitted. They will join in a moment.");
    }

    public MeetHostActionResponse rejectParticipant(UUID hostId, UUID sessionId, String participantId) {
        changeTargetState(hostId, sessionId, participantId, "MENTOR_PARTICIPANT_REJECTED", s -> {
            s.setAdmitted(false);
            s.setRemoved(true);
            s.setWaitingSince(null);
        });
        return pushToProvider("REJECT", "Request declined.", "Request declined",
                () -> provider.removeParticipant(roomNameFor(sessionId), participantId));
    }

    public MeetHostActionResponse removeParticipant(UUID hostId, UUID sessionId, String participantId) {
        changeTargetState(hostId, sessionId, participantId, "MENTOR_PARTICIPANT_REMOVED", s -> {
            s.setRemoved(true);
            s.setAdmitted(false);
            s.setWaitingSince(null);
        });
        return pushToProvider("REMOVE", "Removed from the meeting. They cannot rejoin.",
                "Removal saved: they cannot rejoin",
                () -> provider.removeParticipant(roomNameFor(sessionId), participantId));
    }

    public MeetHostActionResponse muteParticipant(UUID hostId, UUID sessionId, String participantId) {
        return setRestriction(hostId, sessionId, participantId, "MUTE", "MENTOR_PARTICIPANT_MUTED",
                s -> s.setMuted(true), "Microphone turned off. They can't turn it back on until you allow it.",
                "Microphone restriction saved");
    }

    public MeetHostActionResponse allowMicrophone(UUID hostId, UUID sessionId, String participantId) {
        return setRestriction(hostId, sessionId, participantId, "ALLOW_MICROPHONE", "MENTOR_PARTICIPANT_MIC_ALLOWED",
                s -> s.setMuted(false), "They can turn their microphone on again.", "Microphone allowed");
    }

    public MeetHostActionResponse disableCamera(UUID hostId, UUID sessionId, String participantId) {
        return setRestriction(hostId, sessionId, participantId, "DISABLE_CAMERA", "MENTOR_PARTICIPANT_CAMERA_DISABLED",
                s -> s.setCameraDisabled(true), "Camera turned off. They can't turn it back on until you allow it.",
                "Camera restriction saved");
    }

    public MeetHostActionResponse allowCamera(UUID hostId, UUID sessionId, String participantId) {
        return setRestriction(hostId, sessionId, participantId, "ALLOW_CAMERA", "MENTOR_PARTICIPANT_CAMERA_ALLOWED",
                s -> s.setCameraDisabled(false), "They can turn their camera on again.", "Camera allowed");
    }

    private MeetHostActionResponse setRestriction(UUID hostId, UUID sessionId, String participantId, String action,
                                                  String timelineEvent, StateChange change,
                                                  String appliedMessage, String savedOnlyMessage) {
        changeTargetState(hostId, sessionId, participantId, timelineEvent, change);
        List<String> sources = publishSourcesFor(stateOf(sessionId, UUID.fromString(participantId)).orElse(null));
        return pushToProvider(action, appliedMessage, savedOnlyMessage,
                () -> provider.updatePublishPermissions(roomNameFor(sessionId), participantId, sources));
    }

    public MeetHostActionResponse lockMeeting(UUID hostId, UUID sessionId) {
        // Whoever is connected at the moment of locking stays admitted: a lock blocks new entry,
        // it must not evict the engineer if their connection blips.
        Set<String> present;
        try {
            present = provider.listParticipantIdentities(roomNameFor(sessionId));
        } catch (MeetProviderException e) {
            present = Set.of();
        }
        Set<String> connectedNow = present;
        tx.executeWithoutResult(status -> {
            BookedMentorSession session = verifyHostAuthority(hostId, sessionId);
            requireActive(session);
            session.setMeetLocked(true);
            sessionRepository.save(session);
            UUID engineerId = session.getEngineerId();
            MeetParticipantState engineer = stateOf(sessionId, engineerId).orElse(null);
            boolean engineerInRoom = connectedNow.contains(engineerId.toString()) || (engineer != null && engineer.isConnected());
            if (engineerInRoom && (engineer == null || !engineer.isRemoved())) {
                MeetParticipantState s = engineer != null ? engineer : new MeetParticipantState(sessionId, engineerId);
                s.setAdmitted(true);
                participantStateRepository.save(s);
            }
        });
        safeTimeline(hostId, "MENTOR_MEETING_LOCKED", sessionId);
        return pushToProvider("LOCK", "Meeting locked. New arrivals wait for you to admit them.",
                "Meeting locked", () -> provider.setRoomLocked(roomNameFor(sessionId), true));
    }

    public MeetHostActionResponse unlockMeeting(UUID hostId, UUID sessionId) {
        tx.executeWithoutResult(status -> {
            BookedMentorSession session = verifyHostAuthority(hostId, sessionId);
            requireActive(session);
            session.setMeetLocked(false);
            sessionRepository.save(session);
        });
        safeTimeline(hostId, "MENTOR_MEETING_UNLOCKED", sessionId);
        return pushToProvider("UNLOCK", "Meeting unlocked.", "Meeting unlocked",
                () -> provider.setRoomLocked(roomNameFor(sessionId), false));
    }

    public MeetHostActionResponse endMeeting(UUID hostId, UUID sessionId) {
        tx.executeWithoutResult(status -> {
            BookedMentorSession session = verifyHostAuthority(hostId, sessionId);
            if (session.getStatus() == SessionStatus.SCHEDULED) {
                session.setMeetingEndedAt(OffsetDateTime.now());
                session.setStatus(SessionStatus.COMPLETED);
                sessionRepository.save(session);
            } else if (session.getStatus() != SessionStatus.COMPLETED) {
                throw new IllegalStateException("This session is no longer active.");
            }
        });
        safeTimeline(hostId, "MENTOR_MEETING_ENDED", sessionId);
        return pushToProvider("END", "Meeting ended for everyone.", "Session marked complete",
                () -> provider.endRoom(roomNameFor(sessionId)));
    }

    // ─── State ────────────────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public MeetStateResponse getState(UUID currentUserId, UUID sessionId) {
        Seat seat = participantSeat(currentUserId, sessionId);
        BookedMentorSession session = seat.session();
        Names names = names(seat);

        Set<String> live = null;
        if (mediaUnavailableReason() == null && session.getStatus() == SessionStatus.SCHEDULED) {
            try {
                live = provider.listParticipantIdentities(roomNameFor(sessionId));
            } catch (MeetProviderException e) {
                live = null;
            }
        }

        List<MeetStateResponse.Participant> participants = new ArrayList<>();
        participants.add(participant(sessionId, session.getEngineerId(), names.engineer(), "ENGINEER", live));
        participants.add(participant(sessionId, seat.mentorUserId(), names.mentor(), "MENTOR", live));
        if (!seat.isMentor()) {
            participants.removeIf(p -> !p.identity().equals(currentUserId.toString()));
        }
        return new MeetStateResponse(session.getStatus().name(), session.isMeetLocked(), participants);
    }

    private MeetStateResponse.Participant participant(UUID sessionId, UUID userId, String name, String role, Set<String> live) {
        MeetParticipantState s = stateOf(sessionId, userId).orElse(null);
        boolean connected = live != null ? live.contains(userId.toString()) : (s != null && s.isConnected());
        return new MeetStateResponse.Participant(userId.toString(), name, role,
                s != null && s.isAdmitted(), s != null && s.isRemoved(),
                s != null && s.isMuted(), s != null && s.isCameraDisabled(),
                isWaiting(s), s != null ? s.getWaitingSince() : null, connected);
    }

    // ─── Provider webhooks ────────────────────────────────────────────────────

    /**
     * Handles a verified provider webhook. On every join the server re-checks the database and
     * evicts the participant if they should not be there (stale token after removal, lock or end;
     * an identity that does not belong to the session).
     */
    public void handleProviderWebhook(String body, String authorizationHeader) {
        LiveKitRoomService.MeetWebhookEvent event = provider.verifyWebhook(body, authorizationHeader);
        String room = event.roomName();
        if (room == null || !room.startsWith(ROOM_PREFIX)) return;
        UUID sessionId;
        try {
            sessionId = UUID.fromString(room.substring(ROOM_PREFIX.length()));
        } catch (IllegalArgumentException e) {
            return;
        }

        switch (event.event()) {
            case "participant_joined" -> onParticipantJoined(sessionId, room, event.participantIdentity());
            case "participant_left" -> onParticipantLeft(sessionId, event.participantIdentity());
            case "room_finished" -> tx.executeWithoutResult(status ->
                    participantStateRepository.findBySessionId(sessionId).forEach(s -> {
                        if (s.isConnected()) {
                            s.markLeft(OffsetDateTime.now());
                            participantStateRepository.save(s);
                        }
                    }));
            default -> { /* not acted on */ }
        }
    }

    /**
     * Brings the media room in line with the database, for when webhooks are delayed, lost or not
     * configured: everyone in the room is re-checked with the same rules as a fresh join (evicting
     * anyone removed, un-admitted to a locked meeting, or foreign), presence is corrected, and a room
     * whose session has ended is deleted. Bounded by the reconciliation interval.
     *
     * @return the number of participants evicted (and 1 for a deleted room)
     */
    public int reconcileRoom(UUID sessionId) {
        if (!provider.isProviderEnabled()) return 0;
        String room = roomNameFor(sessionId);
        Set<String> present;
        try {
            present = provider.listParticipantIdentities(room);
        } catch (MeetProviderException e) {
            log.warn("[Meet] Reconcile skipped for {}: {}", room, e.getMessage());
            return 0;
        }
        BookedMentorSession session = sessionRepository.findById(sessionId).orElse(null);
        if (session == null) return 0;

        if (session.getStatus() != SessionStatus.SCHEDULED) {
            if (present.isEmpty()) return 0;
            log.warn("[Meet] Reconcile: session {} has ended but its room has {} participant(s); deleting the room", sessionId, present.size());
            try {
                provider.endRoom(room);
            } catch (MeetProviderException e) {
                log.error("[Meet] Reconcile could not delete room {}: {}", room, e.getMessage());
            }
            return 1;
        }

        int evicted = 0;
        for (String identity : present) {
            if (onParticipantJoined(sessionId, room, identity)) evicted++;
        }
        // Participants the database still thinks are connected but who are no longer in the room.
        tx.executeWithoutResult(status -> participantStateRepository.findBySessionId(sessionId).forEach(s -> {
            if (s.isConnected() && !present.contains(s.getUserId().toString())) {
                s.markLeft(OffsetDateTime.now());
                participantStateRepository.save(s);
            }
        }));
        return evicted;
    }

    /** @return true if the participant was evicted */
    private boolean onParticipantJoined(UUID sessionId, String room, String identity) {
        String eviction = tx.execute(status -> {
            BookedMentorSession session = sessionRepository.findById(sessionId).orElse(null);
            if (session == null) return "unknown session";
            HumanMentorProfile mentor = mentorProfileRepository.findById(session.getMentorId()).orElse(null);
            UUID userId;
            try {
                userId = UUID.fromString(identity);
            } catch (IllegalArgumentException | NullPointerException e) {
                return "identity is not an Orvix user";
            }
            boolean isEngineer = userId.equals(session.getEngineerId());
            boolean isMentor = mentor != null && userId.equals(mentor.getUserId());
            if (!isEngineer && !isMentor) return "not a participant of this session";
            if (session.getStatus() != SessionStatus.SCHEDULED) return "session is no longer active";
            MeetParticipantState state = stateOf(sessionId, userId).orElse(null);
            if (state != null && state.isRemoved()) return "removed by the host";
            if (isEngineer && session.isMeetLocked() && (state == null || !state.isAdmitted())) return "meeting is locked";

            MeetParticipantState s = state != null ? state : new MeetParticipantState(sessionId, userId);
            s.markJoined(OffsetDateTime.now());
            participantStateRepository.save(s);
            if (session.getMeetJoinedAt() == null) {
                // Version-neutral: presence bookkeeping must never make a host action fail.
                sessionRepository.markFirstJoin(sessionId, OffsetDateTime.now());
            }
            return null;
        });
        if (eviction != null) {
            log.warn("[Meet] Evicting {} from {}: {}", identity, room, eviction);
            try {
                provider.removeParticipant(room, identity);
            } catch (MeetProviderException e) {
                log.error("[Meet] Could not evict {} from {}: {}", identity, room, e.getMessage());
            }
            return true;
        }
        return false;
    }

    private void onParticipantLeft(UUID sessionId, String identity) {
        UUID userId;
        try {
            userId = UUID.fromString(identity);
        } catch (IllegalArgumentException | NullPointerException e) {
            return;
        }
        tx.executeWithoutResult(status -> stateOf(sessionId, userId).ifPresent(s -> {
            s.markLeft(OffsetDateTime.now());
            participantStateRepository.save(s);
        }));
    }

    // ─── Engineering context ──────────────────────────────────────────────────

    /**
     * The engineering context shown inside the call. Only real data: the experience linked to the
     * booking, the engineer's submission <em>for that experience</em> and its reviews, and the
     * engineer's enrolled company. Anything that is not linked is returned as null; nothing is
     * invented and no unrelated submission is ever shown.
     */
    @Transactional(readOnly = true)
    public MeetContextResponse getSessionContext(UUID currentUserId, UUID sessionId) {
        Seat seat = seat(currentUserId, sessionId);
        if (!seat.isEngineer() && !seat.isMentor()) {
            throw new SecurityException("Forbidden: You are not authorized to view context for this session.");
        }
        BookedMentorSession session = seat.session();

        String topic = session.getTopic() != null ? session.getTopic() : "SYSTEM_DESIGN";
        String topicLabel = switch (topic) {
            case "SYSTEM_DESIGN" -> "System Architecture & Scalability";
            case "PAYMENT_RELIABILITY" -> "Payment Reliability & Resiliency";
            case "DISTRIBUTED_LOCKING" -> "Distributed Locks & Concurrency";
            case "INCIDENT_TRIAGE" -> "Production Incident Triage & Resolution";
            default -> topic.replace("_", " ");
        };

        MeetContextResponse.CompanyContextDTO company = null;
        if (enrollmentRepository != null && companyRepository != null) {
            company = enrollmentRepository.findFirstByUserIdOrderByEnrolledAtDesc(session.getEngineerId())
                    .flatMap(e -> companyRepository.findById(e.getCompanyId()))
                    .map(c -> new MeetContextResponse.CompanyContextDTO(
                            c.getId().toString(), c.getName(), c.getIndustry(), c.getDescription()))
                    .orElse(null);
        }

        MeetContextResponse.ExperienceContextDTO experience = null;
        MeetContextResponse.SubmissionContextDTO submission = null;
        List<MeetContextResponse.ReviewContextDTO> reviews = List.of();

        Experience exp = session.getExperienceId() != null && experienceRepository != null
                ? experienceRepository.findById(session.getExperienceId()).orElse(null) : null;
        if (exp != null) {
            experience = new MeetContextResponse.ExperienceContextDTO(
                    exp.getId(), exp.getTitle(), null, exp.getPrompt(), null, List.of());

            Submission sub = submissionRepository != null
                    ? submissionRepository.findByUserIdAndExperienceId(session.getEngineerId(), exp.getId()).orElse(null)
                    : null;
            if (sub != null) {
                List<Review> subReviews = reviewRepository != null ? reviewRepository.findBySubmissionId(sub.getId()) : List.of();
                submission = new MeetContextResponse.SubmissionContextDTO(
                        sub.getId(), subReviews.isEmpty() ? "SUBMITTED" : "REVIEWED", null, sub.getContent(), sub.getCreatedAt());
                reviews = subReviews.stream()
                        .sorted(Comparator.comparing(Review::getCreatedAt))
                        .map(r -> {
                            User reviewer = userRepository.findById(r.getReviewerId()).orElse(null);
                            return new MeetContextResponse.ReviewContextDTO(
                                    r.getId(),
                                    reviewer != null ? displayName(reviewer) : "Reviewer",
                                    reviewer != null ? reviewer.getRole().name() : null,
                                    null,
                                    r.getFeedback(),
                                    r.getCreatedAt().atZone(ZoneId.systemDefault()).toOffsetDateTime());
                        })
                        .toList();
            }
        }

        return new MeetContextResponse(session.getId(), topic, topicLabel, session.getContext(),
                company, null, null, experience, submission, reviews);
    }

    @Transactional(readOnly = true)
    public MeetContextResponse.SubmissionContextDTO getSessionSubmission(UUID currentUserId, UUID sessionId) {
        return getSessionContext(currentUserId, sessionId).submission();
    }

    // ─── Helpers ──────────────────────────────────────────────────────────────

    private record Names(String engineer, String mentor) {}

    private Names names(Seat seat) {
        User engineerUser = userRepository.findById(seat.session().getEngineerId()).orElse(null);
        User mentorUser = userRepository.findById(seat.mentorUserId()).orElse(null);
        String engineer = engineerUser != null ? displayName(engineerUser) : "Engineer";
        String mentor = mentorUser != null ? displayName(mentorUser)
                : (seat.mentor().getHeadline() != null ? seat.mentor().getHeadline() : "Mentor");
        return new Names(engineer, mentor);
    }

    private static String displayName(User user) {
        if (user.getFirstName() != null && !user.getFirstName().isBlank()) {
            return user.getFirstName() + (user.getLastName() != null ? " " + user.getLastName() : "");
        }
        return user.getEmail().split("@")[0];
    }

    private void safeTimeline(UUID userId, String event, UUID sessionId) {
        try {
            timelineService.recordEvent(userId, event, sessionId);
        } catch (Exception e) {
            log.debug("Timeline event {} not recorded: {}", event, e.getMessage());
        }
    }
}

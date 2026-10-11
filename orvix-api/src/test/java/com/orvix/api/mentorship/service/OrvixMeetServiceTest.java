package com.orvix.api.mentorship.service;

import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.dto.MeetTokenResponse;
import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.SessionStatus;
import com.orvix.api.mentorship.repository.BookedMentorSessionRepository;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Example;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.repository.query.FluentQuery;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.function.Function;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class OrvixMeetServiceTest {

    private StubBookedMentorSessionRepository sessionRepository;
    private StubHumanMentorProfileRepository mentorProfileRepository;
    private StubUserRepository userRepository;
    private StubTimelineService timelineService;
    private com.orvix.api.mentorship.repository.MeetParticipantStateRepository participantStateRepository;
    private final java.util.Map<String, com.orvix.api.mentorship.entity.MeetParticipantState> stateStore = new java.util.HashMap<>();
    private OrvixMeetService meetService;

    private UUID engineerId;
    private UUID mentorUserId;
    private HumanMentorProfile mentorProfile;
    private BookedMentorSession activeSession;

    @BeforeEach
    void setUp() {
        sessionRepository = new StubBookedMentorSessionRepository();
        mentorProfileRepository = new StubHumanMentorProfileRepository();
        userRepository = new StubUserRepository();
        timelineService = new StubTimelineService();
        stateStore.clear();
        participantStateRepository = org.mockito.Mockito.mock(com.orvix.api.mentorship.repository.MeetParticipantStateRepository.class);
        org.mockito.Mockito.when(participantStateRepository.save(org.mockito.ArgumentMatchers.any()))
                .thenAnswer(i -> {
                    com.orvix.api.mentorship.entity.MeetParticipantState s = i.getArgument(0);
                    stateStore.put(s.getSessionId() + ":" + s.getUserId(), s);
                    return s;
                });
        org.mockito.Mockito.when(participantStateRepository.findBySessionIdAndUserId(
                        org.mockito.ArgumentMatchers.any(), org.mockito.ArgumentMatchers.any()))
                .thenAnswer(i -> java.util.Optional.ofNullable(stateStore.get(i.getArgument(0) + ":" + i.getArgument(1))));
        meetService = new OrvixMeetService(sessionRepository, mentorProfileRepository, userRepository,
                timelineService, participantStateRepository, new NoopLiveKitRoomService(), null);

        engineerId = UUID.randomUUID();
        mentorUserId = UUID.randomUUID();

        mentorProfile = new HumanMentorProfile(mentorUserId, "Staff Architect", "Bio", "Orvix", "Staff", 10);
        User engineer = new User(engineerId, "engineer@orvix.dev", "hash", "Alex", "Dev", true, Role.ENGINEER, LocalDateTime.now());
        User mentor = new User(mentorUserId, "mentor@orvix.dev", "hash", "Sarah", "Johnson", true, Role.ENGINEER, LocalDateTime.now());

        userRepository.users.put(engineerId, engineer);
        userRepository.users.put(mentorUserId, mentor);
        mentorProfileRepository.profiles.put(mentorProfile.getId(), mentorProfile);
        mentorProfileRepository.userProfiles.put(mentorUserId, mentorProfile);

        activeSession = new BookedMentorSession(
                engineerId, mentorProfile.getId(), "CALENDLY", "ext-101",
                "SYSTEM_DESIGN", "Context", null,
                OffsetDateTime.now().minusMinutes(5), OffsetDateTime.now().plusMinutes(25),
                "UTC", "https://meet.com/abc", SessionStatus.SCHEDULED
        );
        sessionRepository.sessions.put(activeSession.getId(), activeSession);
    }

    @Test
    void engineerCanGenerateMeetToken() {
        MeetTokenResponse response = meetService.generateMeetToken(engineerId, activeSession.getId());

        assertThat(response.roomName()).isEqualTo("orvix-meet-" + activeSession.getId());
        assertThat(response.participantRole()).isEqualTo("ENGINEER");
        assertThat(response.participantName()).isEqualTo("Alex Dev");
        assertThat(response.token()).isNotBlank();
    }

    @Test
    void mentorCanGenerateMeetToken() {
        MeetTokenResponse response = meetService.generateMeetToken(mentorUserId, activeSession.getId());

        assertThat(response.roomName()).isEqualTo("orvix-meet-" + activeSession.getId());
        assertThat(response.participantRole()).isEqualTo("MENTOR");
        assertThat(response.participantName()).isEqualTo("Sarah Johnson");
        assertThat(response.token()).isNotBlank();
    }

    @Test
    void unauthorizedThirdPartyUserIsRejected_IDOR() {
        UUID thirdPartyUserId = UUID.randomUUID();

        assertThatThrownBy(() -> meetService.generateMeetToken(thirdPartyUserId, activeSession.getId()))
                .isInstanceOf(SecurityException.class)
                .hasMessageContaining("Forbidden: You are not a participant");
    }

    @Test
    void cancelledSessionCannotBeJoined() {
        activeSession.setStatus(SessionStatus.CANCELLED);

        assertThatThrownBy(() -> meetService.generateMeetToken(engineerId, activeSession.getId()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("This session is no longer active");
    }

    @Test
    void sessionOutsideTimeWindowCannotBeJoined() throws Exception {
        BookedMentorSession futureSession = new BookedMentorSession(
                engineerId, mentorProfile.getId(), "CALENDLY", "ext-102",
                "ARCHITECTURE", "Future session", null,
                OffsetDateTime.now().plusDays(2), OffsetDateTime.now().plusDays(2).plusMinutes(30),
                "UTC", "https://meet.com/xyz", SessionStatus.SCHEDULED
        );
        sessionRepository.sessions.put(futureSession.getId(), futureSession);

        var field = OrvixMeetService.class.getDeclaredField("allowAnytime");
        field.setAccessible(true);
        field.set(meetService, false);

        assertThatThrownBy(() -> meetService.generateMeetToken(engineerId, futureSession.getId()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("Session is not currently joinable");
    }

    @Test
    void assignedMentorCanPerformHostActions() {
        String target = engineerId.toString();
        meetService.admitParticipant(mentorUserId, activeSession.getId(), target);
        meetService.muteParticipant(mentorUserId, activeSession.getId(), target);
        meetService.disableCamera(mentorUserId, activeSession.getId(), target);
        meetService.lockMeeting(mentorUserId, activeSession.getId());
        meetService.unlockMeeting(mentorUserId, activeSession.getId());
        meetService.endMeeting(mentorUserId, activeSession.getId());

        BookedMentorSession updated = sessionRepository.sessions.get(activeSession.getId());
        assertThat(updated.getStatus()).isEqualTo(SessionStatus.COMPLETED);
    }

    @Test
    void hostActionOnNonSessionParticipantIsRejected() {
        // A host cannot target an arbitrary / cross-session identity.
        assertThatThrownBy(() -> meetService.muteParticipant(mentorUserId, activeSession.getId(), UUID.randomUUID().toString()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("not part of this session");
    }

    @Test
    void removedParticipantCannotObtainAnotherToken() {
        // Host removes the engineer -> the engineer can no longer get a meeting token (F8).
        meetService.removeParticipant(mentorUserId, activeSession.getId(), engineerId.toString());

        assertThatThrownBy(() -> meetService.generateMeetToken(engineerId, activeSession.getId()))
                .isInstanceOf(SecurityException.class)
                .hasMessageContaining("removed from this meeting");
    }

    @Test
    void lockedMeetingRejectsUnadmittedEngineerButAllowsAdmitted() {
        meetService.lockMeeting(mentorUserId, activeSession.getId());

        // Engineer who has not been admitted is refused.
        assertThatThrownBy(() -> meetService.generateMeetToken(engineerId, activeSession.getId()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("locked");

        // Host can always join a locked room.
        assertThat(meetService.generateMeetToken(mentorUserId, activeSession.getId()).token()).isNotBlank();

        // Once admitted, the engineer may join.
        meetService.admitParticipant(mentorUserId, activeSession.getId(), engineerId.toString());
        assertThat(meetService.generateMeetToken(engineerId, activeSession.getId()).token()).isNotBlank();
    }

    @Test
    void mutedParticipantTokenCannotPublishMicrophone() {
        meetService.muteParticipant(mentorUserId, activeSession.getId(), engineerId.toString());
        MeetTokenResponse resp = meetService.generateMeetToken(engineerId, activeSession.getId());
        // Decode the LiveKit JWT payload and assert microphone is not in the allowed publish sources.
        String seg = resp.token().split("\\.")[1];
        seg = seg + "=".repeat((4 - seg.length() % 4) % 4);
        String payloadJson = new String(java.util.Base64.getUrlDecoder().decode(seg));
        assertThat(payloadJson).contains("canPublishSources");
        assertThat(payloadJson).doesNotContain("microphone");
        assertThat(payloadJson).contains("camera");
    }

    @Test
    void endedMeetingCannotIssueNewToken() {
        meetService.endMeeting(mentorUserId, activeSession.getId());
        assertThatThrownBy(() -> meetService.generateMeetToken(engineerId, activeSession.getId()))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("no longer active");
    }

    @Test
    void disabledMeetIssuesNoTokensEvenToParticipants() {
        org.springframework.test.util.ReflectionTestUtils.setField(meetService, "enabled", false);
        assertThatThrownBy(() -> meetService.generateMeetToken(mentorUserId, activeSession.getId()))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class)
                .hasMessageContaining("not available");
    }

    @Test
    void engineerIsForbiddenFromHostActions() {
        assertThatThrownBy(() -> meetService.admitParticipant(engineerId, activeSession.getId(), "p1"))
                .isInstanceOf(SecurityException.class)
                .hasMessageContaining("Forbidden: Only the assigned mentor");

        assertThatThrownBy(() -> meetService.muteParticipant(engineerId, activeSession.getId(), "p1"))
                .isInstanceOf(SecurityException.class);

        assertThatThrownBy(() -> meetService.lockMeeting(engineerId, activeSession.getId()))
                .isInstanceOf(SecurityException.class);

        assertThatThrownBy(() -> meetService.endMeeting(engineerId, activeSession.getId()))
                .isInstanceOf(SecurityException.class);
    }

    @Test
    void differentMentorIsForbiddenFromHostActions_IDOR() {
        UUID otherMentorUserId = UUID.randomUUID();

        assertThatThrownBy(() -> meetService.admitParticipant(otherMentorUserId, activeSession.getId(), "p1"))
                .isInstanceOf(SecurityException.class)
                .hasMessageContaining("Forbidden: Only the assigned mentor");
    }

    @Test
    void authorizedParticipantsCanFetchSessionContext() {
        var mentorContext = meetService.getSessionContext(mentorUserId, activeSession.getId());
        assertThat(mentorContext.sessionId()).isEqualTo(activeSession.getId());
        assertThat(mentorContext.company().name()).isEqualTo("PayFlow");
        assertThat(mentorContext.experience().title()).isNotBlank();

        var engineerContext = meetService.getSessionContext(engineerId, activeSession.getId());
        assertThat(engineerContext.sessionId()).isEqualTo(activeSession.getId());
    }

    @Test
    void unauthorizedUserIsForbiddenFromSessionContext_IDOR() {
        UUID strangerId = UUID.randomUUID();

        assertThatThrownBy(() -> meetService.getSessionContext(strangerId, activeSession.getId()))
                .isInstanceOf(SecurityException.class)
                .hasMessageContaining("Forbidden: You are not authorized");
    }

    // ─── Manual Stubs ─────────────────────────────────────────────────────────

    private static class StubBookedMentorSessionRepository implements BookedMentorSessionRepository {
        Map<UUID, BookedMentorSession> sessions = new HashMap<>();

        @Override public Optional<BookedMentorSession> findByExternalBookingId(String externalBookingId) { return Optional.empty(); }
        @Override public List<BookedMentorSession> findByEngineerIdOrderByScheduledStartDesc(UUID engineerId) { return List.of(); }
        @Override public List<BookedMentorSession> findByMentorIdOrderByScheduledStartDesc(UUID mentorId) { return List.of(); }
        @Override public List<BookedMentorSession> findEngineerSessionsByStatuses(UUID engineerId, List<SessionStatus> statuses) { return List.of(); }
        @Override public List<BookedMentorSession> findMentorSessionsByStatuses(UUID mentorId, List<SessionStatus> statuses) { return List.of(); }

        @Override public <S extends BookedMentorSession> S save(S entity) { sessions.put(entity.getId(), entity); return entity; }
        @Override public Optional<BookedMentorSession> findById(UUID uuid) { return Optional.ofNullable(sessions.get(uuid)); }
        @Override public boolean existsById(UUID uuid) { return sessions.containsKey(uuid); }
        @Override public List<BookedMentorSession> findAll() { return new ArrayList<>(sessions.values()); }
        @Override public List<BookedMentorSession> findAllById(Iterable<UUID> uuids) { return List.of(); }
        @Override public long count() { return sessions.size(); }
        @Override public void deleteById(UUID uuid) {}
        @Override public void delete(BookedMentorSession entity) {}
        @Override public void deleteAllById(Iterable<? extends UUID> uuids) {}
        @Override public void deleteAll(Iterable<? extends BookedMentorSession> entities) {}
        @Override public void deleteAll() {}
        @Override public void flush() {}
        @Override public <S extends BookedMentorSession> S saveAndFlush(S entity) { return save(entity); }
        @Override public <S extends BookedMentorSession> List<S> saveAllAndFlush(Iterable<S> entities) { return List.of(); }
        @Override public void deleteAllInBatch(Iterable<BookedMentorSession> entities) {}
        @Override public void deleteAllByIdInBatch(Iterable<UUID> uuids) {}
        @Override public void deleteAllInBatch() {}
        @Override public BookedMentorSession getOne(UUID uuid) { return sessions.get(uuid); }
        @Override public BookedMentorSession getById(UUID uuid) { return sessions.get(uuid); }
        @Override public BookedMentorSession getReferenceById(UUID uuid) { return sessions.get(uuid); }
        @Override public <S extends BookedMentorSession> List<S> saveAll(Iterable<S> entities) { return List.of(); }
        @Override public <S extends BookedMentorSession> Optional<S> findOne(Example<S> example) { return Optional.empty(); }
        @Override public <S extends BookedMentorSession> List<S> findAll(Example<S> example) { return List.of(); }
        @Override public <S extends BookedMentorSession> List<S> findAll(Example<S> example, Sort sort) { return List.of(); }
        @Override public <S extends BookedMentorSession> Page<S> findAll(Example<S> example, Pageable pageable) { return null; }
        @Override public <S extends BookedMentorSession> long count(Example<S> example) { return 0; }
        @Override public <S extends BookedMentorSession> boolean exists(Example<S> example) { return false; }
        @Override public <S extends BookedMentorSession, R> R findBy(Example<S> example, Function<FluentQuery.FetchableFluentQuery<S>, R> queryFunction) { return null; }
        @Override public List<BookedMentorSession> findAll(Sort sort) { return List.of(); }
        @Override public Page<BookedMentorSession> findAll(Pageable pageable) { return null; }
    }

    private static class StubHumanMentorProfileRepository implements HumanMentorProfileRepository {
        Map<UUID, HumanMentorProfile> profiles = new HashMap<>();
        Map<UUID, HumanMentorProfile> userProfiles = new HashMap<>();

        @Override public Optional<HumanMentorProfile> findByUserId(UUID userId) { return Optional.ofNullable(userProfiles.get(userId)); }
        @Override public List<HumanMentorProfile> findByIsPublishedTrue() { return List.of(); }
        @Override public List<HumanMentorProfile> findAvailableMentors() { return List.of(); }
        @Override public <S extends HumanMentorProfile> S save(S entity) { profiles.put(entity.getId(), entity); userProfiles.put(entity.getUserId(), entity); return entity; }
        @Override public Optional<HumanMentorProfile> findById(UUID uuid) { return Optional.ofNullable(profiles.get(uuid)); }
        @Override public boolean existsById(UUID uuid) { return profiles.containsKey(uuid); }
        @Override public List<HumanMentorProfile> findAll() { return new ArrayList<>(profiles.values()); }
        @Override public List<HumanMentorProfile> findAllById(Iterable<UUID> uuids) { return List.of(); }
        @Override public long count() { return profiles.size(); }
        @Override public void deleteById(UUID uuid) {}
        @Override public void delete(HumanMentorProfile entity) {}
        @Override public void deleteAllById(Iterable<? extends UUID> uuids) {}
        @Override public void deleteAll(Iterable<? extends HumanMentorProfile> entities) {}
        @Override public void deleteAll() {}
        @Override public void flush() {}
        @Override public <S extends HumanMentorProfile> S saveAndFlush(S entity) { return save(entity); }
        @Override public <S extends HumanMentorProfile> List<S> saveAllAndFlush(Iterable<S> entities) { return List.of(); }
        @Override public void deleteAllInBatch(Iterable<HumanMentorProfile> entities) {}
        @Override public void deleteAllByIdInBatch(Iterable<UUID> uuids) {}
        @Override public void deleteAllInBatch() {}
        @Override public HumanMentorProfile getOne(UUID uuid) { return profiles.get(uuid); }
        @Override public HumanMentorProfile getById(UUID uuid) { return profiles.get(uuid); }
        @Override public HumanMentorProfile getReferenceById(UUID uuid) { return profiles.get(uuid); }
        @Override public <S extends HumanMentorProfile> List<S> saveAll(Iterable<S> entities) { return List.of(); }
        @Override public <S extends HumanMentorProfile> Optional<S> findOne(Example<S> example) { return Optional.empty(); }
        @Override public <S extends HumanMentorProfile> List<S> findAll(Example<S> example) { return List.of(); }
        @Override public <S extends HumanMentorProfile> List<S> findAll(Example<S> example, Sort sort) { return List.of(); }
        @Override public <S extends HumanMentorProfile> Page<S> findAll(Example<S> example, Pageable pageable) { return null; }
        @Override public <S extends HumanMentorProfile> long count(Example<S> example) { return 0; }
        @Override public <S extends HumanMentorProfile> boolean exists(Example<S> example) { return false; }
        @Override public <S extends HumanMentorProfile, R> R findBy(Example<S> example, Function<FluentQuery.FetchableFluentQuery<S>, R> queryFunction) { return null; }
        @Override public List<HumanMentorProfile> findAll(Sort sort) { return List.of(); }
        @Override public Page<HumanMentorProfile> findAll(Pageable pageable) { return null; }
    }

    private static class StubUserRepository implements UserRepository {
        Map<UUID, User> users = new HashMap<>();

        @Override public Optional<User> findById(UUID uuid) { return Optional.ofNullable(users.get(uuid)); }
        @Override public Optional<User> findByEmail(String email) { return Optional.empty(); }
        @Override public boolean existsByEmail(String email) { return false; }
        @Override public <S extends User> S save(S entity) { users.put(entity.getId(), entity); return entity; }
        @Override public boolean existsById(UUID uuid) { return users.containsKey(uuid); }
        @Override public List<User> findAll() { return new ArrayList<>(users.values()); }
        @Override public List<User> findAllById(Iterable<UUID> uuids) { return List.of(); }
        @Override public long count() { return users.size(); }
        @Override public void deleteById(UUID uuid) {}
        @Override public void delete(User entity) {}
        @Override public void deleteAllById(Iterable<? extends UUID> uuids) {}
        @Override public void deleteAll(Iterable<? extends User> entities) {}
        @Override public void deleteAll() {}
        @Override public void flush() {}
        @Override public <S extends User> S saveAndFlush(S entity) { return save(entity); }
        @Override public <S extends User> List<S> saveAllAndFlush(Iterable<S> entities) { return List.of(); }
        @Override public void deleteAllInBatch(Iterable<User> entities) {}
        @Override public void deleteAllByIdInBatch(Iterable<UUID> uuids) {}
        @Override public void deleteAllInBatch() {}
        @Override public User getOne(UUID uuid) { return users.get(uuid); }
        @Override public User getById(UUID uuid) { return users.get(uuid); }
        @Override public User getReferenceById(UUID uuid) { return users.get(uuid); }
        @Override public <S extends User> List<S> saveAll(Iterable<S> entities) { return List.of(); }
        @Override public <S extends User> Optional<S> findOne(Example<S> example) { return Optional.empty(); }
        @Override public <S extends User> List<S> findAll(Example<S> example) { return List.of(); }
        @Override public <S extends User> List<S> findAll(Example<S> example, Sort sort) { return List.of(); }
        @Override public <S extends User> Page<S> findAll(Example<S> example, Pageable pageable) { return null; }
        @Override public <S extends User> long count(Example<S> example) { return 0; }
        @Override public <S extends User> boolean exists(Example<S> example) { return false; }
        @Override public <S extends User, R> R findBy(Example<S> example, Function<FluentQuery.FetchableFluentQuery<S>, R> queryFunction) { return null; }
        @Override public List<User> findAll(Sort sort) { return List.of(); }
        @Override public Page<User> findAll(Pageable pageable) { return null; }
    }

    private static class StubTimelineService extends TimelineService {
        public StubTimelineService() { super(null, null, null, null, null, null, null); }
        @Override public void recordEvent(UUID userId, String eventType, UUID referenceId) {}
    }
}

package com.orvix.api.mentorship.service;

import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.dto.PrivateNoteResponse;
import com.orvix.api.mentorship.dto.SessionWorkspaceResponse;
import com.orvix.api.mentorship.entity.*;
import com.orvix.api.mentorship.repository.*;
import com.orvix.api.timeline.service.TimelineService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Example;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.repository.query.FluentQuery;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.function.Function;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class SessionWorkspaceServiceTest {

    private StubBookedMentorSessionRepository sessionRepository;
    private StubHumanMentorProfileRepository mentorProfileRepository;
    private StubUserRepository userRepository;
    private StubSessionWorkspaceRepository workspaceRepository;
    private StubSessionDiscussionPointRepository discussionPointRepository;
    private StubSessionTechnicalDecisionRepository decisionRepository;
    private StubSessionActionItemRepository actionItemRepository;
    private StubSessionMentorPrivateNoteRepository privateNoteRepository;
    private StubTimelineService timelineService;

    private SessionWorkspaceService workspaceService;

    private UUID engineerId;
    private UUID mentorUserId;
    private UUID mentorProfileId;
    private UUID sessionId;
    private BookedMentorSession session;
    private HumanMentorProfile mentorProfile;
    private User engineerUser;
    private User mentorUser;
    private SessionWorkspace workspace;

    @BeforeEach
    void setUp() {
        sessionRepository = new StubBookedMentorSessionRepository();
        mentorProfileRepository = new StubHumanMentorProfileRepository();
        userRepository = new StubUserRepository();
        workspaceRepository = new StubSessionWorkspaceRepository();
        discussionPointRepository = new StubSessionDiscussionPointRepository();
        decisionRepository = new StubSessionTechnicalDecisionRepository();
        actionItemRepository = new StubSessionActionItemRepository();
        privateNoteRepository = new StubSessionMentorPrivateNoteRepository();
        timelineService = new StubTimelineService();

        workspaceService = new SessionWorkspaceService(
                sessionRepository,
                mentorProfileRepository,
                userRepository,
                workspaceRepository,
                discussionPointRepository,
                decisionRepository,
                actionItemRepository,
                privateNoteRepository,
                timelineService
        );

        engineerId = UUID.randomUUID();
        mentorUserId = UUID.randomUUID();
        mentorProfileId = UUID.randomUUID();
        sessionId = UUID.randomUUID();

        engineerUser = new User(engineerId, "engineer@orvix.dev", "hash", "Alex", "Dev", true, Role.ENGINEER, LocalDateTime.now());
        mentorUser = new User(mentorUserId, "mentor@orvix.dev", "hash", "Sarah", "Mentor", true, Role.ENGINEER, LocalDateTime.now());
        mentorProfile = new HumanMentorProfile(mentorUserId, "Staff Architect", "Bio", "Orvix", "Staff", 10);

        userRepository.users.put(engineerId, engineerUser);
        userRepository.users.put(mentorUserId, mentorUser);
        mentorProfileRepository.profiles.put(mentorProfileId, mentorProfile);

        session = new BookedMentorSession(
                engineerId, mentorProfileId, "CALENDLY", "ext-101",
                "SYSTEM_DESIGN", "Context", null,
                OffsetDateTime.now().minusMinutes(10), OffsetDateTime.now().plusMinutes(50),
                "UTC", "https://meet.orvix.dev", SessionStatus.SCHEDULED
        );
        sessionRepository.sessions.put(sessionId, session);

        workspace = new SessionWorkspace(sessionId);
        workspaceRepository.workspaces.put(sessionId, workspace);
    }

    @Test
    void getWorkspace_Success_AsEngineer() {
        SessionWorkspaceResponse res = workspaceService.getWorkspace(engineerId, sessionId);

        assertThat(res).isNotNull();
        assertThat(res.sessionId()).isEqualTo(sessionId);
        assertThat(res.engineerInfo().name()).contains("Alex");
        assertThat(res.mentorInfo().name()).contains("Sarah");
    }

    @Test
    void getWorkspace_Success_AsMentor() {
        SessionWorkspaceResponse res = workspaceService.getWorkspace(mentorUserId, sessionId);

        assertThat(res).isNotNull();
        assertThat(res.sessionId()).isEqualTo(sessionId);
    }

    @Test
    void getWorkspace_Forbidden_UnrelatedUser() {
        UUID unrelatedId = UUID.randomUUID();

        assertThatThrownBy(() -> workspaceService.getWorkspace(unrelatedId, sessionId))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Access denied");
    }

    @Test
    void updateNotes_Success() {
        SessionWorkspaceResponse res = workspaceService.updateNotes(engineerId, sessionId, "New retry architecture notes");

        assertThat(res).isNotNull();
        assertThat(workspace.getSharedNotes()).isEqualTo("New retry architecture notes");
    }

    @Test
    void addDiscussionPoint_Success() {
        workspaceService.addDiscussionPoint(engineerId, sessionId, "Why Kafka over RabbitMQ?");

        assertThat(discussionPointRepository.discussions).hasSize(1);
        assertThat(discussionPointRepository.discussions.get(0).getContent()).isEqualTo("Why Kafka over RabbitMQ?");
    }

    @Test
    void addTechnicalDecision_Success() {
        workspaceService.addTechnicalDecision(mentorUserId, sessionId, "Idempotency Keys", "Require idempotency keys on all POST requests");

        assertThat(decisionRepository.decisions).hasSize(1);
        assertThat(decisionRepository.decisions.get(0).getTitle()).isEqualTo("Idempotency Keys");
    }

    @Test
    void addActionItem_Success_ValidAssignee() {
        workspaceService.addActionItem(mentorUserId, sessionId, "Write integration test", "Cover duplicate webhook payload scenario", engineerId);

        assertThat(actionItemRepository.items).hasSize(1);
        assertThat(actionItemRepository.items.get(0).getAssigneeId()).isEqualTo(engineerId);
    }

    @Test
    void addActionItem_BadRequest_InvalidAssignee() {
        UUID randomUser = UUID.randomUUID();

        assertThatThrownBy(() -> workspaceService.addActionItem(mentorUserId, sessionId, "Task", "Desc", randomUser))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Invalid assignee");
    }

    @Test
    void getPrivateNotes_Success_AsMentor() {
        SessionMentorPrivateNote privateNote = new SessionMentorPrivateNote(sessionId, mentorUserId, "Engineer has great intuition");
        privateNoteRepository.notesMap.put(sessionId, privateNote);

        PrivateNoteResponse res = workspaceService.getPrivateNotes(mentorUserId, sessionId);

        assertThat(res).isNotNull();
        assertThat(res.notes()).isEqualTo("Engineer has great intuition");
    }

    @Test
    void getPrivateNotes_Forbidden_AsEngineer() {
        assertThatThrownBy(() -> workspaceService.getPrivateNotes(engineerId, sessionId))
                .isInstanceOf(ResponseStatusException.class)
                .hasMessageContaining("Only the assigned mentor can access private mentor notes");
    }

    @Test
    void workspace_PreservedPostMeetingEnd() {
        session.setStatus(SessionStatus.COMPLETED);

        SessionWorkspaceResponse res = workspaceService.getWorkspace(engineerId, sessionId);

        assertThat(res).isNotNull();
        assertThat(res.sessionId()).isEqualTo(sessionId);
    }

    // ── Stubs ─────────────────────────────────────────────────────────────────
    private static class StubTimelineService extends TimelineService {
        public StubTimelineService() { super(null, null, null, null, null, null, null); }
        @Override public void recordEvent(UUID userId, String eventType, UUID referenceId) {}
    }

    private static class StubBookedMentorSessionRepository implements BookedMentorSessionRepository {
        @Override public int markMeetingOpened(UUID id, String room, java.time.OffsetDateTime at) {
            BookedMentorSession s = sessions.get(id);
            if (s == null) return 0;
            if (s.getMeetingStartedAt() == null) s.setMeetingStartedAt(at);
            s.setMeetRoomName(room);
            return 1;
        }
        @Override public int markFirstJoin(UUID id, java.time.OffsetDateTime at) {
            BookedMentorSession s = sessions.get(id);
            if (s == null || s.getMeetJoinedAt() != null) return 0;
            s.setMeetJoinedAt(at);
            return 1;
        }
        @Override public List<BookedMentorSession> findMeetingsToReconcile(java.time.OffsetDateTime startedAfter, java.time.OffsetDateTime endedAfter) {
            return List.of();
        }
        @Override public boolean existsMentorOverlap(UUID mentorId, java.time.OffsetDateTime start, java.time.OffsetDateTime end) {
            return sessions.values().stream().anyMatch(s -> s.getMentorId().equals(mentorId) && s.getStatus() == SessionStatus.SCHEDULED
                    && s.getScheduledStart().isBefore(end) && s.getScheduledEnd().isAfter(start));
        }
        @Override public boolean existsEngineerOverlap(UUID engineerId, java.time.OffsetDateTime start, java.time.OffsetDateTime end) {
            return sessions.values().stream().anyMatch(s -> s.getEngineerId().equals(engineerId) && s.getStatus() == SessionStatus.SCHEDULED
                    && s.getScheduledStart().isBefore(end) && s.getScheduledEnd().isAfter(start));
        }
        Map<UUID, BookedMentorSession> sessions = new HashMap<>();

        @Override public Optional<BookedMentorSession> findById(UUID id) { return Optional.ofNullable(sessions.get(id)); }
        @Override public Optional<BookedMentorSession> findByExternalBookingId(String id) { return Optional.empty(); }
        @Override public List<BookedMentorSession> findByEngineerIdOrderByScheduledStartDesc(UUID engineerId) { return List.of(); }
        @Override public List<BookedMentorSession> findByMentorIdOrderByScheduledStartDesc(UUID mentorId) { return List.of(); }
        @Override public List<BookedMentorSession> findEngineerSessionsByStatuses(UUID engineerId, List<SessionStatus> statuses) { return List.of(); }
        @Override public List<BookedMentorSession> findMentorSessionsByStatuses(UUID mentorId, List<SessionStatus> statuses) { return List.of(); }
        @Override public <S extends BookedMentorSession> S save(S entity) { sessions.put(entity.getId(), entity); return entity; }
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
        @Override public List<HumanMentorProfile> findDiscoverable() {
            return findByIsPublishedTrue().stream().filter(HumanMentorProfile::isApproved).toList();
        }
        @Override public List<HumanMentorProfile> findByApprovalStatusOrderByUpdatedAtAsc(com.orvix.api.mentorship.entity.MentorApprovalStatus status) {
            return List.of();
        }
        @Override public Optional<HumanMentorProfile> lockById(UUID id) { return findById(id); }
        Map<UUID, HumanMentorProfile> profiles = new HashMap<>();

        @Override public Optional<HumanMentorProfile> findById(UUID uuid) { return Optional.ofNullable(profiles.get(uuid)); }
        @Override public Optional<HumanMentorProfile> findByUserId(UUID userId) { return Optional.empty(); }
        @Override public List<HumanMentorProfile> findByIsPublishedTrue() { return List.of(); }
        @Override public List<HumanMentorProfile> findAvailableMentors() { return List.of(); }
        @Override public <S extends HumanMentorProfile> S save(S entity) { profiles.put(entity.getId(), entity); return entity; }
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

    private static class StubSessionWorkspaceRepository implements SessionWorkspaceRepository {
        Map<UUID, SessionWorkspace> workspaces = new HashMap<>();

        @Override public Optional<SessionWorkspace> findBySessionId(UUID sessionId) { return Optional.ofNullable(workspaces.get(sessionId)); }
        @Override public <S extends SessionWorkspace> S save(S entity) { workspaces.put(entity.getSessionId(), entity); return entity; }
        @Override public Optional<SessionWorkspace> findById(UUID uuid) { return Optional.empty(); }
        @Override public boolean existsById(UUID uuid) { return false; }
        @Override public List<SessionWorkspace> findAll() { return List.of(); }
        @Override public List<SessionWorkspace> findAllById(Iterable<UUID> uuids) { return List.of(); }
        @Override public long count() { return 0; }
        @Override public void deleteById(UUID uuid) {}
        @Override public void delete(SessionWorkspace entity) {}
        @Override public void deleteAllById(Iterable<? extends UUID> uuids) {}
        @Override public void deleteAll(Iterable<? extends SessionWorkspace> entities) {}
        @Override public void deleteAll() {}
        @Override public void flush() {}
        @Override public <S extends SessionWorkspace> S saveAndFlush(S entity) { return save(entity); }
        @Override public <S extends SessionWorkspace> List<S> saveAllAndFlush(Iterable<S> entities) { return List.of(); }
        @Override public void deleteAllInBatch(Iterable<SessionWorkspace> entities) {}
        @Override public void deleteAllByIdInBatch(Iterable<UUID> uuids) {}
        @Override public void deleteAllInBatch() {}
        @Override public SessionWorkspace getOne(UUID uuid) { return null; }
        @Override public SessionWorkspace getById(UUID uuid) { return null; }
        @Override public SessionWorkspace getReferenceById(UUID uuid) { return null; }
        @Override public <S extends SessionWorkspace> List<S> saveAll(Iterable<S> entities) { return List.of(); }
        @Override public <S extends SessionWorkspace> Optional<S> findOne(Example<S> example) { return Optional.empty(); }
        @Override public <S extends SessionWorkspace> List<S> findAll(Example<S> example) { return List.of(); }
        @Override public <S extends SessionWorkspace> List<S> findAll(Example<S> example, Sort sort) { return List.of(); }
        @Override public <S extends SessionWorkspace> Page<S> findAll(Example<S> example, Pageable pageable) { return null; }
        @Override public <S extends SessionWorkspace> long count(Example<S> example) { return 0; }
        @Override public <S extends SessionWorkspace> boolean exists(Example<S> example) { return false; }
        @Override public <S extends SessionWorkspace, R> R findBy(Example<S> example, Function<FluentQuery.FetchableFluentQuery<S>, R> queryFunction) { return null; }
        @Override public List<SessionWorkspace> findAll(Sort sort) { return List.of(); }
        @Override public Page<SessionWorkspace> findAll(Pageable pageable) { return null; }
    }

    private static class StubSessionDiscussionPointRepository implements SessionDiscussionPointRepository {
        List<SessionDiscussionPoint> discussions = new ArrayList<>();

        @Override public List<SessionDiscussionPoint> findByWorkspaceIdOrderByCreatedAtAsc(UUID workspaceId) {
            return discussions.stream().filter(d -> d.getWorkspaceId().equals(workspaceId)).toList();
        }
        @Override public <S extends SessionDiscussionPoint> S save(S entity) { discussions.add(entity); return entity; }
        @Override public Optional<SessionDiscussionPoint> findById(UUID uuid) {
            return discussions.stream().filter(d -> d.getId().equals(uuid)).findFirst();
        }
        @Override public void delete(SessionDiscussionPoint entity) { discussions.remove(entity); }
        @Override public boolean existsById(UUID uuid) { return false; }
        @Override public List<SessionDiscussionPoint> findAll() { return List.of(); }
        @Override public List<SessionDiscussionPoint> findAllById(Iterable<UUID> uuids) { return List.of(); }
        @Override public long count() { return 0; }
        @Override public void deleteById(UUID uuid) {}
        @Override public void deleteAllById(Iterable<? extends UUID> uuids) {}
        @Override public void deleteAll(Iterable<? extends SessionDiscussionPoint> entities) {}
        @Override public void deleteAll() {}
        @Override public void flush() {}
        @Override public <S extends SessionDiscussionPoint> S saveAndFlush(S entity) { return save(entity); }
        @Override public <S extends SessionDiscussionPoint> List<S> saveAllAndFlush(Iterable<S> entities) { return List.of(); }
        @Override public void deleteAllInBatch(Iterable<SessionDiscussionPoint> entities) {}
        @Override public void deleteAllByIdInBatch(Iterable<UUID> uuids) {}
        @Override public void deleteAllInBatch() {}
        @Override public SessionDiscussionPoint getOne(UUID uuid) { return null; }
        @Override public SessionDiscussionPoint getById(UUID uuid) { return null; }
        @Override public SessionDiscussionPoint getReferenceById(UUID uuid) { return null; }
        @Override public <S extends SessionDiscussionPoint> List<S> saveAll(Iterable<S> entities) { return List.of(); }
        @Override public <S extends SessionDiscussionPoint> Optional<S> findOne(Example<S> example) { return Optional.empty(); }
        @Override public <S extends SessionDiscussionPoint> List<S> findAll(Example<S> example) { return List.of(); }
        @Override public <S extends SessionDiscussionPoint> List<S> findAll(Example<S> example, Sort sort) { return List.of(); }
        @Override public <S extends SessionDiscussionPoint> Page<S> findAll(Example<S> example, Pageable pageable) { return null; }
        @Override public <S extends SessionDiscussionPoint> long count(Example<S> example) { return 0; }
        @Override public <S extends SessionDiscussionPoint> boolean exists(Example<S> example) { return false; }
        @Override public <S extends SessionDiscussionPoint, R> R findBy(Example<S> example, Function<FluentQuery.FetchableFluentQuery<S>, R> queryFunction) { return null; }
        @Override public List<SessionDiscussionPoint> findAll(Sort sort) { return List.of(); }
        @Override public Page<SessionDiscussionPoint> findAll(Pageable pageable) { return null; }
    }

    private static class StubSessionTechnicalDecisionRepository implements SessionTechnicalDecisionRepository {
        List<SessionTechnicalDecision> decisions = new ArrayList<>();

        @Override public List<SessionTechnicalDecision> findByWorkspaceIdOrderByCreatedAtAsc(UUID workspaceId) {
            return decisions.stream().filter(d -> d.getWorkspaceId().equals(workspaceId)).toList();
        }
        @Override public <S extends SessionTechnicalDecision> S save(S entity) { decisions.add(entity); return entity; }
        @Override public Optional<SessionTechnicalDecision> findById(UUID uuid) {
            return decisions.stream().filter(d -> d.getId().equals(uuid)).findFirst();
        }
        @Override public void delete(SessionTechnicalDecision entity) { decisions.remove(entity); }
        @Override public boolean existsById(UUID uuid) { return false; }
        @Override public List<SessionTechnicalDecision> findAll() { return List.of(); }
        @Override public List<SessionTechnicalDecision> findAllById(Iterable<UUID> uuids) { return List.of(); }
        @Override public long count() { return 0; }
        @Override public void deleteById(UUID uuid) {}
        @Override public void deleteAllById(Iterable<? extends UUID> uuids) {}
        @Override public void deleteAll(Iterable<? extends SessionTechnicalDecision> entities) {}
        @Override public void deleteAll() {}
        @Override public void flush() {}
        @Override public <S extends SessionTechnicalDecision> S saveAndFlush(S entity) { return save(entity); }
        @Override public <S extends SessionTechnicalDecision> List<S> saveAllAndFlush(Iterable<S> entities) { return List.of(); }
        @Override public void deleteAllInBatch(Iterable<SessionTechnicalDecision> entities) {}
        @Override public void deleteAllByIdInBatch(Iterable<UUID> uuids) {}
        @Override public void deleteAllInBatch() {}
        @Override public SessionTechnicalDecision getOne(UUID uuid) { return null; }
        @Override public SessionTechnicalDecision getById(UUID uuid) { return null; }
        @Override public SessionTechnicalDecision getReferenceById(UUID uuid) { return null; }
        @Override public <S extends SessionTechnicalDecision> List<S> saveAll(Iterable<S> entities) { return List.of(); }
        @Override public <S extends SessionTechnicalDecision> Optional<S> findOne(Example<S> example) { return Optional.empty(); }
        @Override public <S extends SessionTechnicalDecision> List<S> findAll(Example<S> example) { return List.of(); }
        @Override public <S extends SessionTechnicalDecision> List<S> findAll(Example<S> example, Sort sort) { return List.of(); }
        @Override public <S extends SessionTechnicalDecision> Page<S> findAll(Example<S> example, Pageable pageable) { return null; }
        @Override public <S extends SessionTechnicalDecision> long count(Example<S> example) { return 0; }
        @Override public <S extends SessionTechnicalDecision> boolean exists(Example<S> example) { return false; }
        @Override public <S extends SessionTechnicalDecision, R> R findBy(Example<S> example, Function<FluentQuery.FetchableFluentQuery<S>, R> queryFunction) { return null; }
        @Override public List<SessionTechnicalDecision> findAll(Sort sort) { return List.of(); }
        @Override public Page<SessionTechnicalDecision> findAll(Pageable pageable) { return null; }
    }

    private static class StubSessionActionItemRepository implements SessionActionItemRepository {
        List<SessionActionItem> items = new ArrayList<>();

        @Override public List<SessionActionItem> findByWorkspaceIdOrderByCreatedAtAsc(UUID workspaceId) {
            return items.stream().filter(i -> i.getWorkspaceId().equals(workspaceId)).toList();
        }
        @Override public <S extends SessionActionItem> S save(S entity) { items.add(entity); return entity; }
        @Override public Optional<SessionActionItem> findById(UUID uuid) {
            return items.stream().filter(i -> i.getId().equals(uuid)).findFirst();
        }
        @Override public void delete(SessionActionItem entity) { items.remove(entity); }
        @Override public boolean existsById(UUID uuid) { return false; }
        @Override public List<SessionActionItem> findAll() { return List.of(); }
        @Override public List<SessionActionItem> findAllById(Iterable<UUID> uuids) { return List.of(); }
        @Override public long count() { return 0; }
        @Override public void deleteById(UUID uuid) {}
        @Override public void deleteAllById(Iterable<? extends UUID> uuids) {}
        @Override public void deleteAll(Iterable<? extends SessionActionItem> entities) {}
        @Override public void deleteAll() {}
        @Override public void flush() {}
        @Override public <S extends SessionActionItem> S saveAndFlush(S entity) { return save(entity); }
        @Override public <S extends SessionActionItem> List<S> saveAllAndFlush(Iterable<S> entities) { return List.of(); }
        @Override public void deleteAllInBatch(Iterable<SessionActionItem> entities) {}
        @Override public void deleteAllByIdInBatch(Iterable<UUID> uuids) {}
        @Override public void deleteAllInBatch() {}
        @Override public SessionActionItem getOne(UUID uuid) { return null; }
        @Override public SessionActionItem getById(UUID uuid) { return null; }
        @Override public SessionActionItem getReferenceById(UUID uuid) { return null; }
        @Override public <S extends SessionActionItem> List<S> saveAll(Iterable<S> entities) { return List.of(); }
        @Override public <S extends SessionActionItem> Optional<S> findOne(Example<S> example) { return Optional.empty(); }
        @Override public <S extends SessionActionItem> List<S> findAll(Example<S> example) { return List.of(); }
        @Override public <S extends SessionActionItem> List<S> findAll(Example<S> example, Sort sort) { return List.of(); }
        @Override public <S extends SessionActionItem> Page<S> findAll(Example<S> example, Pageable pageable) { return null; }
        @Override public <S extends SessionActionItem> long count(Example<S> example) { return 0; }
        @Override public <S extends SessionActionItem> boolean exists(Example<S> example) { return false; }
        @Override public <S extends SessionActionItem, R> R findBy(Example<S> example, Function<FluentQuery.FetchableFluentQuery<S>, R> queryFunction) { return null; }
        @Override public List<SessionActionItem> findAll(Sort sort) { return List.of(); }
        @Override public Page<SessionActionItem> findAll(Pageable pageable) { return null; }
    }

    private static class StubSessionMentorPrivateNoteRepository implements SessionMentorPrivateNoteRepository {
        Map<UUID, SessionMentorPrivateNote> notesMap = new HashMap<>();

        @Override public Optional<SessionMentorPrivateNote> findBySessionId(UUID sessionId) {
            return Optional.ofNullable(notesMap.get(sessionId));
        }
        @Override public <S extends SessionMentorPrivateNote> S save(S entity) {
            notesMap.put(entity.getSessionId(), entity);
            return entity;
        }
        @Override public Optional<SessionMentorPrivateNote> findById(UUID uuid) { return Optional.empty(); }
        @Override public boolean existsById(UUID uuid) { return false; }
        @Override public List<SessionMentorPrivateNote> findAll() { return List.of(); }
        @Override public List<SessionMentorPrivateNote> findAllById(Iterable<UUID> uuids) { return List.of(); }
        @Override public long count() { return 0; }
        @Override public void deleteById(UUID uuid) {}
        @Override public void delete(SessionMentorPrivateNote entity) {}
        @Override public void deleteAllById(Iterable<? extends UUID> uuids) {}
        @Override public void deleteAll(Iterable<? extends SessionMentorPrivateNote> entities) {}
        @Override public void deleteAll() {}
        @Override public void flush() {}
        @Override public <S extends SessionMentorPrivateNote> S saveAndFlush(S entity) { return save(entity); }
        @Override public <S extends SessionMentorPrivateNote> List<S> saveAllAndFlush(Iterable<S> entities) { return List.of(); }
        @Override public void deleteAllInBatch(Iterable<SessionMentorPrivateNote> entities) {}
        @Override public void deleteAllByIdInBatch(Iterable<UUID> uuids) {}
        @Override public void deleteAllInBatch() {}
        @Override public SessionMentorPrivateNote getOne(UUID uuid) { return null; }
        @Override public SessionMentorPrivateNote getById(UUID uuid) { return null; }
        @Override public SessionMentorPrivateNote getReferenceById(UUID uuid) { return null; }
        @Override public <S extends SessionMentorPrivateNote> List<S> saveAll(Iterable<S> entities) { return List.of(); }
        @Override public <S extends SessionMentorPrivateNote> Optional<S> findOne(Example<S> example) { return Optional.empty(); }
        @Override public <S extends SessionMentorPrivateNote> List<S> findAll(Example<S> example) { return List.of(); }
        @Override public <S extends SessionMentorPrivateNote> List<S> findAll(Example<S> example, Sort sort) { return List.of(); }
        @Override public <S extends SessionMentorPrivateNote> Page<S> findAll(Example<S> example, Pageable pageable) { return null; }
        @Override public <S extends SessionMentorPrivateNote> long count(Example<S> example) { return 0; }
        @Override public <S extends SessionMentorPrivateNote> boolean exists(Example<S> example) { return false; }
        @Override public <S extends SessionMentorPrivateNote, R> R findBy(Example<S> example, Function<FluentQuery.FetchableFluentQuery<S>, R> queryFunction) { return null; }
        @Override public List<SessionMentorPrivateNote> findAll(Sort sort) { return List.of(); }
        @Override public Page<SessionMentorPrivateNote> findAll(Pageable pageable) { return null; }
    }
}

package com.orvix.api.mentorship.service;

import com.orvix.api.identity.entity.Role;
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

class BookedSessionServiceTest {

    private StubBookedMentorSessionRepository sessionRepository;
    private StubHumanMentorProfileRepository mentorProfileRepository;
    private StubUserRepository userRepository;
    private StubTimelineService timelineService;
    private BookedSessionService sessionService;

    private UUID engineerId;
    private UUID mentorUserId;
    private HumanMentorProfile mentorProfile;
    private User engineer;
    private User mentorUser;

    @BeforeEach
    void setUp() {
        sessionRepository = new StubBookedMentorSessionRepository();
        mentorProfileRepository = new StubHumanMentorProfileRepository();
        userRepository = new StubUserRepository();
        timelineService = new StubTimelineService();
        sessionService = new BookedSessionService(sessionRepository, mentorProfileRepository, userRepository, timelineService);

        engineerId = UUID.randomUUID();
        mentorUserId = UUID.randomUUID();

        mentorProfile = new HumanMentorProfile(mentorUserId, "Principal Architect", "Bio", "Orvix", "Principal Engineer", 12);
        mentorProfile.setCalendlyUrl("https://calendly.com/mentor/30min");
        mentorProfile.setSchedulingConnected(true);

        engineer = new User(engineerId, "engineer@orvix.dev", "hash", "Alex", "Dev", true, Role.ENGINEER, LocalDateTime.now());
        mentorUser = new User(mentorUserId, "mentor@orvix.dev", "hash", "Sarah", "Johnson", true, Role.ENGINEER, LocalDateTime.now());

        userRepository.users.put(engineerId, engineer);
        userRepository.users.put(mentorUserId, mentorUser);
        mentorProfileRepository.profiles.put(mentorProfile.getId(), mentorProfile);
        mentorProfileRepository.userProfiles.put(mentorUserId, mentorProfile);
    }

    @Test
    void createSession_shouldSaveScheduledSession() {
        CreateBookingContextRequest request = new CreateBookingContextRequest(
                "SYSTEM_DESIGN",
                "Need guidance on eventual consistency trade-offs",
                null,
                null,
                OffsetDateTime.now().plusDays(1),
                OffsetDateTime.now().plusDays(1).plusMinutes(30),
                "UTC"
        );

        BookedSessionResponse response = sessionService.createSession(engineerId, mentorProfile, request);

        assertThat(response.topic()).isEqualTo("SYSTEM_DESIGN");
        assertThat(response.context()).isEqualTo("Need guidance on eventual consistency trade-offs");
        assertThat(response.status()).isEqualTo(SessionStatus.SCHEDULED);
        assertThat(response.canJoin()).isTrue();
        // The meeting link comes from the mentor's profile, and the external id is server-generated.
        BookedMentorSession saved = sessionRepository.sessions.values().iterator().next();
        assertThat(saved.getMeetingUrl()).isEqualTo("https://calendly.com/mentor/30min");
        assertThat(saved.getExternalBookingId()).startsWith("booking-");
    }

    private CreateBookingContextRequest at(OffsetDateTime start, OffsetDateTime end, UUID reference) {
        return new CreateBookingContextRequest("SYSTEM_DESIGN", "ctx", null, reference, start, end, "UTC");
    }

    @Test
    void createSession_requiresAChosenTime() {
        assertThatThrownBy(() -> sessionService.createSession(engineerId, mentorProfile, at(null, null, null)))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("Choose the date and time");
    }

    @Test
    void createSession_rejectsPastOrInvertedOrOverlongTimes() {
        OffsetDateTime t = OffsetDateTime.now().plusDays(2);
        assertThatThrownBy(() -> sessionService.createSession(engineerId, mentorProfile,
                at(OffsetDateTime.now().minusHours(2), OffsetDateTime.now().minusHours(1), null)))
                .isInstanceOf(IllegalArgumentException.class).hasMessageContaining("past");
        assertThatThrownBy(() -> sessionService.createSession(engineerId, mentorProfile, at(t, t.minusMinutes(30), null)))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> sessionService.createSession(engineerId, mentorProfile, at(t, t.plusHours(5), null)))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void createSession_rejectsDoubleBookingTheMentor() {
        OffsetDateTime t = OffsetDateTime.now().plusDays(3);
        sessionService.createSession(engineerId, mentorProfile, at(t, t.plusMinutes(30), null));

        UUID otherEngineer = UUID.randomUUID();
        userRepository.users.put(otherEngineer, new User(otherEngineer, "other@orvix.dev", "hash", "Other", "Dev", true, Role.ENGINEER, LocalDateTime.now()));
        assertThatThrownBy(() -> sessionService.createSession(otherEngineer, mentorProfile,
                at(t.plusMinutes(15), t.plusMinutes(45), null)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("already has a session");

        // Back-to-back is fine.
        sessionService.createSession(otherEngineer, mentorProfile, at(t.plusMinutes(30), t.plusMinutes(60), null));
    }

    @Test
    void webhook_inviteeCreatedAttachesBookingByReference() {
        UUID reference = UUID.randomUUID();
        OffsetDateTime t = OffsetDateTime.now().plusDays(4);
        sessionService.createSession(engineerId, mentorProfile, at(t, t.plusMinutes(30), reference));
        BookedMentorSession session = sessionRepository.sessions.values().iterator().next();

        CalendlyWebhookPayload payload = new CalendlyWebhookPayload("invitee.created",
                new CalendlyWebhookPayload.PayloadData("https://api.calendly.com/scheduled_events/E1/invitees/I1", null,
                        "alex@orvix.dev", "Alex Dev", "active", null, null, "Africa/Lagos", null, List.of(),
                        new CalendlyWebhookPayload.TrackingData(null, "orvix", null, reference.toString(), null, null),
                        new CalendlyWebhookPayload.ScheduledEvent("https://api.calendly.com/scheduled_events/E1", "30 min",
                                "2030-01-01T10:00:00Z", "2030-01-01T10:45:00Z",
                                new CalendlyWebhookPayload.LocationData("google_conference", "https://meet.google.com/real-link", null), "active")));

        sessionService.processWebhookBooking(payload);

        assertThat(session.getScheduledStart()).isEqualTo(OffsetDateTime.parse("2030-01-01T10:00:00Z"));
        assertThat(session.getScheduledEnd()).isEqualTo(OffsetDateTime.parse("2030-01-01T10:45:00Z"));
        assertThat(session.getMeetingUrl()).isEqualTo("https://meet.google.com/real-link");
        assertThat(session.getExternalBookingId()).isEqualTo("https://api.calendly.com/scheduled_events/E1/invitees/I1");
    }

    @Test
    void webhook_unmatchedInviteeCreatedNeverCreatesASession() {
        CalendlyWebhookPayload payload = new CalendlyWebhookPayload("invitee.created",
                new CalendlyWebhookPayload.PayloadData("https://api.calendly.com/x/invitees/unknown", null,
                        "someone@example.com", "Someone", "active", "2030-01-01T10:00:00Z", "2030-01-01T10:30:00Z",
                        "UTC", null, List.of(), null, null));

        sessionService.processWebhookBooking(payload);

        assertThat(sessionRepository.sessions).isEmpty();
    }

    @Test
    void getSessionById_shouldAuthorizeParticipantOnly() {
        BookedMentorSession session = new BookedMentorSession(
                engineerId, mentorProfile.getId(), "CALENDLY", "ext-1",
                "ARCHITECTURE", "Context", null, OffsetDateTime.now(), OffsetDateTime.now().plusMinutes(30),
                "UTC", "https://meet.com/abc", SessionStatus.SCHEDULED
        );
        sessionRepository.sessions.put(session.getId(), session);

        UUID unauthorizedUserId = UUID.randomUUID();

        assertThatThrownBy(() -> sessionService.getSessionById(unauthorizedUserId, session.getId()))
                .isInstanceOf(SecurityException.class)
                .hasMessage("You are not authorized to view this mentorship session.");
    }

    @Test
    void processWebhookBooking_shouldUpdateExistingSessionIdempotently() {
        BookedMentorSession existingSession = new BookedMentorSession(
                engineerId, mentorProfile.getId(), "CALENDLY", "ext-evt-99",
                "DEBUGGING", "Debugging deadlock issue", null, OffsetDateTime.now(), OffsetDateTime.now().plusMinutes(30),
                "UTC", "https://meet.com/xyz", SessionStatus.SCHEDULED
        );
        sessionRepository.sessions.put(existingSession.getId(), existingSession);
        sessionRepository.extSessions.put("ext-evt-99", existingSession);

        CalendlyWebhookPayload payload = new CalendlyWebhookPayload(
                "invitee.canceled",
                new CalendlyWebhookPayload.PayloadData("ext-evt-99", "ext-evt-99", "alex@orvix.dev", "Alex Dev", "canceled",
                        "2026-09-01T10:00:00Z", "2026-09-01T10:30:00Z", "UTC", null, List.of(), null, null)
        );

        sessionService.processWebhookBooking(payload);

        assertThat(existingSession.getStatus()).isEqualTo(SessionStatus.CANCELLED);
    }

    // ─── Manual Stubs ─────────────────────────────────────────────────────────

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
        Map<String, BookedMentorSession> extSessions = new HashMap<>();

        @Override
        public Optional<BookedMentorSession> findByExternalBookingId(String externalBookingId) {
            return Optional.ofNullable(extSessions.get(externalBookingId));
        }

        @Override
        public List<BookedMentorSession> findByEngineerIdOrderByScheduledStartDesc(UUID engineerId) {
            List<BookedMentorSession> list = new ArrayList<>();
            for (BookedMentorSession s : sessions.values()) {
                if (s.getEngineerId().equals(engineerId)) list.add(s);
            }
            return list;
        }

        @Override
        public List<BookedMentorSession> findByMentorIdOrderByScheduledStartDesc(UUID mentorId) {
            List<BookedMentorSession> list = new ArrayList<>();
            for (BookedMentorSession s : sessions.values()) {
                if (s.getMentorId().equals(mentorId)) list.add(s);
            }
            return list;
        }

        @Override
        public List<BookedMentorSession> findEngineerSessionsByStatuses(UUID engineerId, List<SessionStatus> statuses) {
            return List.of();
        }

        @Override
        public List<BookedMentorSession> findMentorSessionsByStatuses(UUID mentorId, List<SessionStatus> statuses) {
            return List.of();
        }

        @Override
        public <S extends BookedMentorSession> S save(S entity) {
            sessions.put(entity.getId(), entity);
            if (entity.getExternalBookingId() != null) {
                extSessions.put(entity.getExternalBookingId(), entity);
            }
            return entity;
        }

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
        @Override public List<HumanMentorProfile> findDiscoverable() {
            return findByIsPublishedTrue().stream().filter(HumanMentorProfile::isApproved).toList();
        }
        @Override public List<HumanMentorProfile> findByApprovalStatusOrderByUpdatedAtAsc(com.orvix.api.mentorship.entity.MentorApprovalStatus status) {
            return List.of();
        }
        @Override public Optional<HumanMentorProfile> lockById(UUID id) { return findById(id); }
        Map<UUID, HumanMentorProfile> profiles = new HashMap<>();
        Map<UUID, HumanMentorProfile> userProfiles = new HashMap<>();

        @Override public Optional<HumanMentorProfile> findByUserId(UUID userId) { return Optional.ofNullable(userProfiles.get(userId)); }
        @Override public List<HumanMentorProfile> findByIsPublishedTrue() { return new ArrayList<>(profiles.values()); }
        @Override public List<HumanMentorProfile> findAvailableMentors() { return new ArrayList<>(profiles.values()); }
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

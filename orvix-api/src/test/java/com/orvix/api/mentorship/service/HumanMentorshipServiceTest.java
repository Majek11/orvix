package com.orvix.api.mentorship.service;

import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.dto.*;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Example;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.repository.query.FluentQuery;

import java.time.LocalDateTime;
import java.util.*;
import java.util.function.Function;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class HumanMentorshipServiceTest {

    private StubHumanMentorProfileRepository mentorProfileRepository;
    private StubUserRepository userRepository;
    private StubBookedSessionService bookedSessionService;
    private HumanMentorshipService mentorshipService;

    private UUID mentorUserId;
    private UUID engineerUserId;
    private HumanMentorProfile mentorProfile;
    private User mentorUser;
    private User engineerUser;

    @BeforeEach
    void setUp() {
        mentorProfileRepository = new StubHumanMentorProfileRepository();
        userRepository = new StubUserRepository();
        bookedSessionService = new StubBookedSessionService();
        mentorshipService = new HumanMentorshipService(mentorProfileRepository, userRepository, bookedSessionService);

        mentorUserId = UUID.randomUUID();
        engineerUserId = UUID.randomUUID();

        mentorProfile = new HumanMentorProfile(mentorUserId, "Staff Architect", "Passionate about distributed systems", "Tech Corp", "Staff Engineer", 10);
        mentorUser = new User(mentorUserId, "mentor@orvix.dev", "hash", "Sarah", "Johnson", true, Role.ENGINEER, LocalDateTime.now());
        engineerUser = new User(engineerUserId, "engineer@orvix.dev", "hash", "Alex", "Dev", true, Role.ENGINEER, LocalDateTime.now());

        userRepository.users.put(mentorUserId, mentorUser);
        userRepository.users.put(engineerUserId, engineerUser);
        mentorProfileRepository.profiles.put(mentorProfile.getId(), mentorProfile);
        mentorProfileRepository.userProfiles.put(mentorUserId, mentorProfile);
    }

    @Test
    void getPublishedMentors_shouldReturnOnlyPublishedAndApproved() {
        mentorProfile.setPublished(true);
        // Published but not yet approved by an administrator: not discoverable.
        assertThat(mentorshipService.getPublishedMentors()).isEmpty();

        mentorProfile.review(com.orvix.api.mentorship.entity.MentorApprovalStatus.APPROVED, UUID.randomUUID(), null);
        List<HumanMentorResponse> result = mentorshipService.getPublishedMentors();

        assertThat(result).hasSize(1);
        assertThat(result.get(0).headline()).isEqualTo("Staff Architect");
        assertThat(result.get(0).mentorName()).isEqualTo("Sarah Johnson");
    }

    @Test
    void connectScheduling_shouldEnableBooking() {
        ConnectSchedulingRequest req = new ConnectSchedulingRequest("https://calendly.com/sarah/30min", "https://api.calendly.com/users/123");
        HumanMentorResponse response = mentorshipService.connectScheduling(mentorUserId, req);

        assertThat(response.schedulingConnected()).isTrue();
        assertThat(response.calendlyUrl()).isEqualTo("https://calendly.com/sarah/30min");
    }

    @Test
    void getBookingContext_shouldRejectSelfBooking() {
        assertThatThrownBy(() -> mentorshipService.getBookingContext(mentorUserId, mentorProfile.getId()))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessage("You cannot book a mentorship session with yourself.");
    }

    @Test
    void approvedProfileReturnsToReviewWhenAVettedClaimChangesButNotForBioEdits() {
        mentorProfile.review(com.orvix.api.mentorship.entity.MentorApprovalStatus.APPROVED, UUID.randomUUID(), null);
        mentorshipService.updateMentorProfile(mentorUserId, new com.orvix.api.mentorship.dto.UpdateMentorProfileRequest(
                null, "A longer bio", null, null, null, null, null));
        assertThat(mentorProfile.getApprovalStatus()).isEqualTo(com.orvix.api.mentorship.entity.MentorApprovalStatus.APPROVED);

        mentorshipService.updateMentorProfile(mentorUserId, new com.orvix.api.mentorship.dto.UpdateMentorProfileRequest(
                null, null, "Different Corp", null, null, null, null));
        assertThat(mentorProfile.getApprovalStatus()).isEqualTo(com.orvix.api.mentorship.entity.MentorApprovalStatus.PENDING);
    }

    @Test
    void suspendedProfileStaysSuspendedWhenEdited() {
        mentorProfile.review(com.orvix.api.mentorship.entity.MentorApprovalStatus.SUSPENDED, UUID.randomUUID(), "abuse report");
        mentorshipService.updateMentorProfile(mentorUserId, new com.orvix.api.mentorship.dto.UpdateMentorProfileRequest(
                "New headline", null, null, null, null, null, null));
        assertThat(mentorProfile.getApprovalStatus()).isEqualTo(com.orvix.api.mentorship.entity.MentorApprovalStatus.SUSPENDED);
    }

    @Test
    void unpublishedMentorIsHiddenFromOthersButVisibleToTheOwner() {
        mentorProfile.setPublished(false);
        assertThatThrownBy(() -> mentorshipService.getBookingContext(engineerUserId, mentorProfile.getId()))
                .isInstanceOf(IllegalArgumentException.class).hasMessage("Mentor not found.");
        assertThatThrownBy(() -> mentorshipService.getMentorById(engineerUserId, mentorProfile.getId()))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(mentorshipService.getMentorById(mentorUserId, mentorProfile.getId()).headline()).isEqualTo("Staff Architect");
    }

    @Test
    void getBookingContext_shouldReturnAvailableTopics() {
        mentorProfile.setPublished(true);
        mentorProfile.review(com.orvix.api.mentorship.entity.MentorApprovalStatus.APPROVED, UUID.randomUUID(), null);
        BookingContextResponse response = mentorshipService.getBookingContext(engineerUserId, mentorProfile.getId());

        assertThat(response.mentorName()).isEqualTo("Sarah Johnson");
        assertThat(response.topics()).contains("SYSTEM_DESIGN", "ARCHITECTURE", "DISTRIBUTED_SYSTEMS");
    }

    // ─── Manual Stubs ─────────────────────────────────────────────────────────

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

        @Override
        public Optional<HumanMentorProfile> findByUserId(UUID userId) {
            return Optional.ofNullable(userProfiles.get(userId));
        }

        @Override
        public List<HumanMentorProfile> findByIsPublishedTrue() {
            List<HumanMentorProfile> list = new ArrayList<>();
            for (HumanMentorProfile p : profiles.values()) {
                if (Boolean.TRUE.equals(p.getPublished())) list.add(p);
            }
            return list;
        }

        @Override
        public List<HumanMentorProfile> findAvailableMentors() {
            List<HumanMentorProfile> list = new ArrayList<>();
            for (HumanMentorProfile p : profiles.values()) {
                if (p.canAcceptBookings()) list.add(p);
            }
            return list;
        }

        @Override public <S extends HumanMentorProfile> S save(S entity) {
            profiles.put(entity.getId(), entity);
            userProfiles.put(entity.getUserId(), entity);
            return entity;
        }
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

    private static class StubBookedSessionService extends BookedSessionService {
        public StubBookedSessionService() {
            super(null, null, null, null);
        }
        @Override
        public BookedSessionResponse createSession(UUID engineerId, HumanMentorProfile mentor, CreateBookingContextRequest request) {
            return null;
        }
    }
}

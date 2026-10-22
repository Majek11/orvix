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

import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.repository.SubmissionRepository;
import com.orvix.api.mentorship.dto.MeetHostActionResponse;
import com.orvix.api.review.entity.Review;
import com.orvix.api.review.repository.ReviewRepository;
import io.livekit.server.AccessToken;
import io.livekit.server.CanPublishSources;
import io.livekit.server.RoomJoin;
import io.livekit.server.RoomName;
import org.mockito.ArgumentMatchers;
import org.mockito.Mockito;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.AbstractPlatformTransactionManager;
import org.springframework.transaction.support.DefaultTransactionStatus;
import org.springframework.transaction.support.TransactionTemplate;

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
    private FakeProvider provider;
    private ExperienceRepository experienceRepository;
    private SubmissionRepository submissionRepository;
    private ReviewRepository reviewRepository;

    private OrvixMeetService newService(LiveKitRoomService p) {
        experienceRepository = Mockito.mock(ExperienceRepository.class);
        submissionRepository = Mockito.mock(SubmissionRepository.class);
        reviewRepository = Mockito.mock(ReviewRepository.class);
        Mockito.when(experienceRepository.findById(ArgumentMatchers.any())).thenReturn(Optional.empty());
        Mockito.when(submissionRepository.findByUserIdAndExperienceId(ArgumentMatchers.any(), ArgumentMatchers.any())).thenReturn(Optional.empty());
        Mockito.when(reviewRepository.findBySubmissionId(ArgumentMatchers.any())).thenReturn(List.of());
        return new OrvixMeetService(sessionRepository, mentorProfileRepository, userRepository,
                timelineService, participantStateRepository, p, new TransactionTemplate(new InlineTxManager()),
                submissionRepository, experienceRepository, reviewRepository, null, null);
    }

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
        provider = new FakeProvider();
        meetService = newService(provider);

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

        // Engineer who has not been admitted gets no token: they wait, and the host can see them waiting.
        MeetTokenResponse waiting = meetService.generateMeetToken(engineerId, activeSession.getId());
        assertThat(waiting.admission()).isEqualTo("WAITING_FOR_HOST");
        assertThat(waiting.token()).isNull();
        var hostView = meetService.getState(mentorUserId, activeSession.getId());
        assertThat(hostView.participants()).anyMatch(p -> p.identity().equals(engineerId.toString()) && p.waiting());

        // Host can always join a locked room.
        assertThat(meetService.generateMeetToken(mentorUserId, activeSession.getId()).token()).isNotBlank();

        // Once admitted, the engineer may join.
        meetService.admitParticipant(mentorUserId, activeSession.getId(), engineerId.toString());
        MeetTokenResponse admitted = meetService.generateMeetToken(engineerId, activeSession.getId());
        assertThat(admitted.admission()).isEqualTo("ADMITTED");
        assertThat(admitted.token()).isNotBlank();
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
        assertThat(provider.calls).contains("endRoom:orvix-meet-" + activeSession.getId());
    }

    @Test
    void noProviderMeansNoTokenAndJoinInfoSaysUnavailable() {
        OrvixMeetService noProvider = newService(new NoopLiveKitRoomService());
        assertThatThrownBy(() -> noProvider.generateMeetToken(engineerId, activeSession.getId()))
                .isInstanceOf(org.springframework.web.server.ResponseStatusException.class)
                .hasMessageContaining("Live meetings are unavailable");
        var info = noProvider.getJoinInfo(engineerId, activeSession.getId());
        assertThat(info.mediaAvailable()).isFalse();
        assertThat(info.unavailableReason()).contains("Live meetings are unavailable");
        assertThat(info.mediaProvider()).isEqualTo("none");
    }

    @Test
    void tokenIsShortLivedAndScopedToTheSessionRoomAndIdentity() {
        MeetTokenResponse resp = meetService.generateMeetToken(engineerId, activeSession.getId());
        assertThat(resp.serverUrl()).isEqualTo("wss://test.livekit.example");
        assertThat(resp.expiresAt()).isBefore(OffsetDateTime.now().plusMinutes(11));
        String payload = decodePayload(resp.token());
        assertThat(payload).contains("\"room\":\"orvix-meet-" + activeSession.getId() + "\"");
        assertThat(payload).contains("\"sub\":\"" + engineerId + "\"");
        assertThat(provider.calls).contains("ensureRoom:orvix-meet-" + activeSession.getId());
    }

    @Test
    void removeDisconnectsThroughTheProvider() {
        MeetHostActionResponse r = meetService.removeParticipant(mentorUserId, activeSession.getId(), engineerId.toString());
        assertThat(r.providerApplied()).isTrue();
        assertThat(provider.calls).contains("remove:orvix-meet-" + activeSession.getId() + ":" + engineerId);
    }

    @Test
    void providerFailureStillPersistsTheRemovalAndSaysSoHonestly() {
        provider.fail = true;
        MeetHostActionResponse r = meetService.removeParticipant(mentorUserId, activeSession.getId(), engineerId.toString());
        assertThat(r.saved()).isTrue();
        assertThat(r.providerApplied()).isFalse();
        assertThat(r.message()).contains("could not be updated");
        provider.fail = false;
        assertThatThrownBy(() -> meetService.generateMeetToken(engineerId, activeSession.getId()))
                .isInstanceOf(SecurityException.class);
    }

    @Test
    void muteRevokesMicrophoneLiveAndAllowRestoresIt() {
        meetService.muteParticipant(mentorUserId, activeSession.getId(), engineerId.toString());
        assertThat(provider.lastSources).doesNotContain("microphone").contains("camera");
        meetService.allowMicrophone(mentorUserId, activeSession.getId(), engineerId.toString());
        assertThat(provider.lastSources).contains("microphone", "camera");
        assertThat(meetService.generateMeetToken(engineerId, activeSession.getId()).publishSources()).contains("microphone");
    }

    @Test
    void hostCannotTargetThemselves() {
        assertThatThrownBy(() -> meetService.removeParticipant(mentorUserId, activeSession.getId(), mentorUserId.toString()))
                .isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void hostControlsAreRefusedAfterTheMeetingEnded() {
        meetService.endMeeting(mentorUserId, activeSession.getId());
        assertThatThrownBy(() -> meetService.lockMeeting(mentorUserId, activeSession.getId()))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining("ended");
    }

    @Test
    void webhookEvictsARemovedParticipantRejoiningWithAStaleToken() {
        meetService.removeParticipant(mentorUserId, activeSession.getId(), engineerId.toString());
        provider.calls.clear();
        provider.nextEvent = new LiveKitRoomService.MeetWebhookEvent("ev1", "participant_joined",
                "orvix-meet-" + activeSession.getId(), engineerId.toString(), 0);
        meetService.handleProviderWebhook("{}", "valid");
        assertThat(provider.calls).contains("remove:orvix-meet-" + activeSession.getId() + ":" + engineerId);
    }

    @Test
    void webhookEvictsAnUnadmittedEngineerFromALockedMeeting() {
        meetService.lockMeeting(mentorUserId, activeSession.getId());
        provider.calls.clear();
        provider.nextEvent = new LiveKitRoomService.MeetWebhookEvent("ev2", "participant_joined",
                "orvix-meet-" + activeSession.getId(), engineerId.toString(), 0);
        meetService.handleProviderWebhook("{}", "valid");
        assertThat(provider.calls).contains("remove:orvix-meet-" + activeSession.getId() + ":" + engineerId);
    }

    @Test
    void lockingKeepsTheConnectedEngineerAdmitted() {
        provider.present = Set.of(engineerId.toString(), mentorUserId.toString());
        meetService.lockMeeting(mentorUserId, activeSession.getId());
        provider.calls.clear();
        provider.nextEvent = new LiveKitRoomService.MeetWebhookEvent("ev3", "participant_joined",
                "orvix-meet-" + activeSession.getId(), engineerId.toString(), 0);
        meetService.handleProviderWebhook("{}", "valid");
        assertThat(provider.calls).noneMatch(c -> c.startsWith("remove:"));
    }

    @Test
    void webhookEvictsAnIdentityThatIsNotPartOfTheSession() {
        provider.nextEvent = new LiveKitRoomService.MeetWebhookEvent("ev4", "participant_joined",
                "orvix-meet-" + activeSession.getId(), UUID.randomUUID().toString(), 0);
        meetService.handleProviderWebhook("{}", "valid");
        assertThat(provider.calls).anyMatch(c -> c.startsWith("remove:"));
    }

    @Test
    void webhookWithBadSignatureIsRejected() {
        assertThatThrownBy(() -> meetService.handleProviderWebhook("{}", "forged"))
                .isInstanceOf(SecurityException.class);
    }

    @Test
    void reconcileEvictsARemovedParticipantStillInTheRoomWithoutAnyWebhook() {
        meetService.removeParticipant(mentorUserId, activeSession.getId(), engineerId.toString());
        provider.calls.clear();
        provider.present = Set.of(engineerId.toString(), mentorUserId.toString());

        int actions = meetService.reconcileRoom(activeSession.getId());

        assertThat(actions).isEqualTo(1);
        assertThat(provider.calls).containsExactly("remove:orvix-meet-" + activeSession.getId() + ":" + engineerId);
    }

    @Test
    void reconcileDeletesTheRoomOfAnEndedSessionThatStillHasParticipants() {
        provider.present = Set.of(engineerId.toString());
        activeSession.setStatus(SessionStatus.COMPLETED);

        assertThat(meetService.reconcileRoom(activeSession.getId())).isEqualTo(1);
        assertThat(provider.calls).contains("endRoom:orvix-meet-" + activeSession.getId());
    }

    @Test
    void reconcileLeavesAuthorisedParticipantsAloneAndSurvivesProviderOutages() {
        provider.present = Set.of(engineerId.toString(), mentorUserId.toString());
        assertThat(meetService.reconcileRoom(activeSession.getId())).isZero();
        assertThat(provider.calls).noneMatch(c -> c.startsWith("remove:"));

        provider.fail = true;
        assertThat(meetService.reconcileRoom(activeSession.getId())).isZero();  // logged, retried next pass
    }

    @Test
    void anUnreachableProviderFailsTokenIssuanceHonestly() {
        provider.fail = true;
        assertThatThrownBy(() -> meetService.generateMeetToken(engineerId, activeSession.getId()))
                .isInstanceOf(MeetProviderException.class)
                .hasMessageContaining("could not be reached");
    }

    private static String decodePayload(String jwt) {
        String seg = jwt.split("\\.")[1];
        seg = seg + "=".repeat((4 - seg.length() % 4) % 4);
        return new String(java.util.Base64.getUrlDecoder().decode(seg));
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

        var engineerContext = meetService.getSessionContext(engineerId, activeSession.getId());
        assertThat(engineerContext.sessionId()).isEqualTo(activeSession.getId());
    }

    @Test
    void contextWithoutALinkedExperienceInventsNothingAndLeaksNoOtherSubmission() {
        // The engineer has a submission for some unrelated experience; it must not be shown.
        Mockito.when(submissionRepository.findByUserId(engineerId)).thenReturn(List.of(
                new Submission(UUID.randomUUID(), engineerId, UUID.randomUUID(), "unrelated private work", LocalDateTime.now())));
        var ctx = meetService.getSessionContext(mentorUserId, activeSession.getId());
        assertThat(ctx.experience()).isNull();
        assertThat(ctx.submission()).isNull();
        assertThat(ctx.company()).isNull();
        assertThat(ctx.reviews()).isEmpty();
    }

    @Test
    void contextShowsTheLinkedExperienceSubmissionAndItsReviews() {
        UUID expId = UUID.randomUUID();
        BookedMentorSession linked = new BookedMentorSession(
                engineerId, mentorProfile.getId(), "CALENDLY", "ext-linked", "SYSTEM_DESIGN", "ctx", expId,
                OffsetDateTime.now().minusMinutes(5), OffsetDateTime.now().plusMinutes(25), "UTC", null, SessionStatus.SCHEDULED);
        sessionRepository.sessions.put(linked.getId(), linked);
        Submission sub = new Submission(UUID.randomUUID(), engineerId, expId, "my solution", LocalDateTime.now());
        UUID reviewerId = UUID.randomUUID();
        userRepository.users.put(reviewerId, new User(reviewerId, "rev@orvix.dev", "hash", "Rita", "Reviewer", true, Role.REVIEWER, LocalDateTime.now()));
        Mockito.when(experienceRepository.findById(expId)).thenReturn(Optional.of(new Experience(expId, "Idempotent webhooks", "Design it", LocalDateTime.now())));
        Mockito.when(submissionRepository.findByUserIdAndExperienceId(engineerId, expId)).thenReturn(Optional.of(sub));
        Mockito.when(reviewRepository.findBySubmissionId(sub.getId())).thenReturn(List.of(
                new Review(UUID.randomUUID(), sub.getId(), reviewerId, "Solid retry handling", LocalDateTime.now())));

        var ctx = meetService.getSessionContext(mentorUserId, linked.getId());
        assertThat(ctx.experience().title()).isEqualTo("Idempotent webhooks");
        assertThat(ctx.submission().content()).isEqualTo("my solution");
        assertThat(ctx.submission().status()).isEqualTo("REVIEWED");
        assertThat(ctx.reviews()).singleElement().satisfies(r -> {
            assertThat(r.reviewerName()).isEqualTo("Rita Reviewer");
            assertThat(r.overallAssessment()).isEqualTo("Solid retry handling");
        });
    }

    @Test
    void unauthorizedUserIsForbiddenFromSessionContext_IDOR() {
        UUID strangerId = UUID.randomUUID();

        assertThatThrownBy(() -> meetService.getSessionContext(strangerId, activeSession.getId()))
                .isInstanceOf(SecurityException.class)
                .hasMessageContaining("Forbidden: You are not authorized");
    }

    // ─── Manual Stubs ─────────────────────────────────────────────────────────

    /** Runs TransactionTemplate callbacks inline (no real database in this unit test). */
    static class InlineTxManager extends AbstractPlatformTransactionManager {
        @Override protected Object doGetTransaction() { return new Object(); }
        @Override protected void doBegin(Object transaction, TransactionDefinition definition) {}
        @Override protected void doCommit(DefaultTransactionStatus status) {}
        @Override protected void doRollback(DefaultTransactionStatus status) {}
    }

    /** Records provider calls; signs real LiveKit tokens with the official SDK. */
    static class FakeProvider implements LiveKitRoomService {
        final List<String> calls = new ArrayList<>();
        List<String> lastSources;
        boolean fail;
        Set<String> present = Set.of();
        MeetWebhookEvent nextEvent;

        private void maybeFail() { if (fail) throw new MeetProviderException("The meeting server could not be reached."); }

        @Override public boolean isProviderEnabled() { return true; }
        @Override public String providerName() { return "livekit"; }
        @Override public String clientUrl() { return "wss://test.livekit.example"; }
        @Override public String createParticipantToken(String roomName, String identity, String displayName, String metadata,
                                                       List<String> publishSources, java.time.Duration ttl) {
            AccessToken t = new AccessToken("APItest", "test-secret-test-secret-test-secret-123");
            t.setIdentity(identity);
            t.setName(displayName);
            t.setMetadata(metadata);
            t.setTtl(ttl.toMillis());
            t.addGrants(new RoomJoin(true), new RoomName(roomName), new CanPublishSources(publishSources));
            return t.toJwt();
        }
        @Override public void ensureRoom(String roomName) { maybeFail(); calls.add("ensureRoom:" + roomName); }
        @Override public Set<String> listParticipantIdentities(String roomName) { maybeFail(); return present; }
        @Override public void updatePublishPermissions(String roomName, String identity, List<String> allowedSources) {
            maybeFail(); lastSources = allowedSources; calls.add("perm:" + roomName + ":" + identity);
        }
        @Override public void removeParticipant(String roomName, String identity) { maybeFail(); calls.add("remove:" + roomName + ":" + identity); }
        @Override public void setRoomLocked(String roomName, boolean locked) { maybeFail(); calls.add("lock:" + roomName + ":" + locked); }
        @Override public void endRoom(String roomName) { maybeFail(); calls.add("endRoom:" + roomName); }
        @Override public MeetWebhookEvent verifyWebhook(String body, String authorizationHeader) {
            if (!"valid".equals(authorizationHeader)) throw new SecurityException("Invalid webhook signature.");
            return nextEvent;
        }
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

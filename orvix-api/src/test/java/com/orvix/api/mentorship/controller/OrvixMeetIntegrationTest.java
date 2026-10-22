package com.orvix.api.mentorship.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.SessionStatus;
import com.orvix.api.mentorship.repository.BookedMentorSessionRepository;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import io.livekit.server.AccessToken;
import io.livekit.server.RoomServiceClient;
import livekit.LivekitModels;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Orvix Meet through the real HTTP stack: JWT security, controllers, services, PostgreSQL
 * (Flyway V1..latest) and a real LiveKit server. Media itself is not exercised here.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class OrvixMeetIntegrationTest {

    private static final String LK_KEY = "devkey";
    private static final String LK_SECRET = "secret";

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Container
    static GenericContainer<?> livekit = new GenericContainer<>("livekit/livekit-server:v1.13.7")
            .withCommand("--dev", "--bind", "0.0.0.0")
            .withExposedPorts(7880)
            .waitingFor(Wait.forHttp("/").forPort(7880).withStartupTimeout(Duration.ofSeconds(60)));

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("orvix.meet.provider", () -> "livekit");
        registry.add("orvix.meet.api-key", () -> LK_KEY);
        registry.add("orvix.meet.api-secret", () -> LK_SECRET);
        registry.add("orvix.meet.server-url", () -> "ws://" + livekit.getHost() + ":" + livekit.getMappedPort(7880));
    }

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired JwtService jwtService;
    @Autowired UserRepository userRepository;
    @Autowired HumanMentorProfileRepository mentorProfileRepository;
    @Autowired BookedMentorSessionRepository sessionRepository;

    User engineer;
    User mentor;
    User stranger;
    BookedMentorSession session;

    private String bearer(User u) {
        return "Bearer " + jwtService.generateToken(u);
    }

    private User user(String prefix, Role role) {
        return userRepository.save(new User(UUID.randomUUID(), prefix + "-" + UUID.randomUUID() + "@example.com",
                "hash", null, null, true, role, LocalDateTime.now()));
    }

    private BookedMentorSession newSession(User eng, HumanMentorProfile profile) {
        return sessionRepository.save(new BookedMentorSession(eng.getId(), profile.getId(), "CALENDLY",
                "booking-" + UUID.randomUUID(), "SYSTEM_DESIGN", "Context", null,
                OffsetDateTime.now().minusMinutes(5), OffsetDateTime.now().plusMinutes(25), "UTC", null,
                SessionStatus.SCHEDULED));
    }

    @BeforeEach
    void setUp() {
        engineer = user("eng", Role.ENGINEER);
        mentor = user("mentor", Role.ENGINEER);
        stranger = user("stranger", Role.ENGINEER);
        HumanMentorProfile profile = mentorProfileRepository.save(
                new HumanMentorProfile(mentor.getId(), "Staff Engineer", "Bio", "Orvix", "Staff", 8));
        session = newSession(engineer, profile);
    }

    private JsonNode postJson(String url, User as) throws Exception {
        String body = mockMvc.perform(post(url).header("Authorization", bearer(as)))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(body);
    }

    @Test
    void lobbyReportsARealProviderAndParticipantsGetScopedTokens() throws Exception {
        mockMvc.perform(get("/api/v1/sessions/" + session.getId() + "/meet").header("Authorization", bearer(engineer)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.mediaAvailable").value(true))
                .andExpect(jsonPath("$.mediaProvider").value("livekit"))
                .andExpect(jsonPath("$.admission").value("OPEN"))
                .andExpect(jsonPath("$.otherParticipantPresent").value(false));

        JsonNode token = postJson("/api/v1/sessions/" + session.getId() + "/meet/token", engineer);
        assertThat(token.get("admission").asText()).isEqualTo("ADMITTED");
        assertThat(token.get("participantIdentity").asText()).isEqualTo(engineer.getId().toString());
        assertThat(token.get("otherParticipantIdentity").asText()).isEqualTo(mentor.getId().toString());
        assertThat(token.get("token").asText()).isNotBlank();

        // The room now exists on the real LiveKit server.
        RoomServiceClient sdk = RoomServiceClient.createClient(
                "http://" + livekit.getHost() + ":" + livekit.getMappedPort(7880), LK_KEY, LK_SECRET);
        List<LivekitModels.Room> rooms = sdk.listRooms(List.of("orvix-meet-" + session.getId())).execute().body();
        assertThat(rooms).hasSize(1);
    }

    @Test
    void nonParticipantsCannotGetTokensOrContextOrState() throws Exception {
        String base = "/api/v1/sessions/" + session.getId();
        mockMvc.perform(post(base + "/meet/token").header("Authorization", bearer(stranger))).andExpect(status().isForbidden());
        mockMvc.perform(get(base + "/meet").header("Authorization", bearer(stranger))).andExpect(status().isForbidden());
        mockMvc.perform(get(base + "/meet/state").header("Authorization", bearer(stranger))).andExpect(status().isForbidden());
        mockMvc.perform(get(base + "/context").header("Authorization", bearer(stranger))).andExpect(status().isForbidden());
        mockMvc.perform(post(base + "/meet/token")).andExpect(status().isUnauthorized());
    }

    @Test
    void onlyTheAssignedMentorCanUseHostControls() throws Exception {
        String base = "/api/v1/sessions/" + session.getId() + "/meet";
        mockMvc.perform(post(base + "/remove/" + engineer.getId()).header("Authorization", bearer(engineer))).andExpect(status().isForbidden());
        mockMvc.perform(post(base + "/lock").header("Authorization", bearer(stranger))).andExpect(status().isForbidden());
        mockMvc.perform(post(base + "/end").header("Authorization", bearer(engineer))).andExpect(status().isForbidden());
        // A mentor of a different session cannot act on this one.
        User otherMentor = user("other-mentor", Role.ENGINEER);
        mentorProfileRepository.save(new HumanMentorProfile(otherMentor.getId(), "Other", "Bio", "Orvix", "Staff", 3));
        mockMvc.perform(post(base + "/lock").header("Authorization", bearer(otherMentor))).andExpect(status().isForbidden());
    }

    @Test
    void removedEngineerIsRefusedAndTheLockedLobbyFlowWorks() throws Exception {
        String base = "/api/v1/sessions/" + session.getId();

        // Lock: the engineer waits (no token), the host sees them waiting, then admits them.
        assertThat(postJson(base + "/meet/lock", mentor).get("providerApplied").asBoolean()).isTrue();
        JsonNode waiting = postJson(base + "/meet/token", engineer);
        assertThat(waiting.get("admission").asText()).isEqualTo("WAITING_FOR_HOST");
        assertThat(waiting.get("token").isNull()).isTrue();
        mockMvc.perform(get(base + "/meet/state").header("Authorization", bearer(mentor)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.meetLocked").value(true))
                .andExpect(jsonPath("$.participants[0].waiting").value(true));
        postJson(base + "/meet/admit/" + engineer.getId(), mentor);
        assertThat(postJson(base + "/meet/token", engineer).get("admission").asText()).isEqualTo("ADMITTED");

        // Remove: applied on the real server, and no new token afterwards.
        JsonNode removed = postJson(base + "/meet/remove/" + engineer.getId(), mentor);
        assertThat(removed.get("saved").asBoolean()).isTrue();
        assertThat(removed.get("providerApplied").asBoolean()).isTrue();
        mockMvc.perform(post(base + "/meet/token").header("Authorization", bearer(engineer)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get(base + "/meet").header("Authorization", bearer(engineer)))
                .andExpect(jsonPath("$.admission").value("REMOVED"));
    }

    @Test
    void hostCanLockRightAfterJoiningWhilePresenceIsRecorded() throws Exception {
        String base = "/api/v1/sessions/" + session.getId();
        postJson(base + "/meet/token", mentor);
        String body = "{\"event\":\"participant_joined\",\"id\":\"EV_" + UUID.randomUUID() + "\","
                + "\"room\":{\"name\":\"orvix-meet-" + session.getId() + "\"},"
                + "\"participant\":{\"identity\":\"" + mentor.getId() + "\"}}";
        mockMvc.perform(post("/api/v1/meet/livekit/webhook").contentType("application/webhook+json").content(body)
                .header("Authorization", webhookToken(body, LK_SECRET))).andExpect(status().isOk());
        org.assertj.core.api.Assertions.assertThat(postJson(base + "/meet/lock", mentor).get("saved").asBoolean()).isTrue();
    }

    @Test
    void endingTheMeetingCompletesTheSessionAndDeletesTheRoom() throws Exception {
        String base = "/api/v1/sessions/" + session.getId();
        postJson(base + "/meet/token", mentor); // creates the room
        JsonNode ended = postJson(base + "/meet/end", mentor);
        assertThat(ended.get("providerApplied").asBoolean()).isTrue();

        assertThat(sessionRepository.findById(session.getId()).orElseThrow().getStatus()).isEqualTo(SessionStatus.COMPLETED);
        mockMvc.perform(post(base + "/meet/token").header("Authorization", bearer(engineer))).andExpect(status().isBadRequest());
        RoomServiceClient sdk = RoomServiceClient.createClient(
                "http://" + livekit.getHost() + ":" + livekit.getMappedPort(7880), LK_KEY, LK_SECRET);
        assertThat(sdk.listRooms(List.of("orvix-meet-" + session.getId())).execute().body()).isEmpty();
    }

    @Test
    void liveKitWebhookRequiresAValidSignatureAndRecordsPresence() throws Exception {
        String body = "{\"event\":\"participant_joined\",\"id\":\"EV_" + UUID.randomUUID() + "\","
                + "\"room\":{\"name\":\"orvix-meet-" + session.getId() + "\"},"
                + "\"participant\":{\"identity\":\"" + engineer.getId() + "\"}}";

        mockMvc.perform(post("/api/v1/meet/livekit/webhook").contentType("application/webhook+json").content(body))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/meet/livekit/webhook").contentType("application/webhook+json").content(body)
                        .header("Authorization", webhookToken(body, "wrong-secret")))
                .andExpect(status().isUnauthorized());

        Long versionBefore = sessionRepository.findById(session.getId()).orElseThrow().getVersion();
        mockMvc.perform(post("/api/v1/meet/livekit/webhook").contentType("application/webhook+json").content(body)
                        .header("Authorization", webhookToken(body, LK_SECRET)))
                .andExpect(status().isOk());
        // Presence bookkeeping must not bump the optimistic-lock version: a host locking or ending the
        // meeting at that moment would otherwise fail with 409 (found in the two-browser run).
        assert sessionRepository.findById(session.getId()).orElseThrow().getVersion().equals(versionBefore);
        // Presence comes from the webhook (no live provider participants exist in this test).
        assertThat(sessionRepository.findById(session.getId()).orElseThrow().getMeetJoinedAt()).isNotNull();
    }

    @Test
    void workspaceItemsOfAnotherSessionCannotBeEditedThroughYourOwnSession() throws Exception {
        // The victim session's mentor adds a discussion point.
        String victimBody = mockMvc.perform(post("/api/v1/sessions/" + session.getId() + "/workspace/discussions")
                        .header("Authorization", bearer(mentor))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\"private point\"}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        String pointId = objectMapper.readTree(victimBody).get("discussionPoints").get(0).get("id").asText();

        // The stranger books their own session with the same mentor and targets the victim's item.
        BookedMentorSession own = newSession(stranger, mentorProfileRepository.findByUserId(mentor.getId()).orElseThrow());
        mockMvc.perform(patch("/api/v1/sessions/" + own.getId() + "/workspace/discussions/" + pointId)
                        .header("Authorization", bearer(stranger))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"content\":\"defaced\"}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void calendlyWebhookIsDisabledWithoutASigningKey() throws Exception {
        mockMvc.perform(post("/api/v1/integrations/scheduling/webhook").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"event\":\"invitee.canceled\",\"payload\":{\"uri\":\"" + session.getExternalBookingId() + "\"}}"))
                .andExpect(status().isServiceUnavailable());
        assertThat(sessionRepository.findById(session.getId()).orElseThrow().getStatus()).isEqualTo(SessionStatus.SCHEDULED);
    }

    private static String webhookToken(String body, String secret) throws Exception {
        AccessToken t = new AccessToken(LK_KEY, secret);
        t.setSha256(Base64.getEncoder().encodeToString(
                MessageDigest.getInstance("SHA-256").digest(body.getBytes(StandardCharsets.UTF_8))));
        return t.toJwt();
    }
}

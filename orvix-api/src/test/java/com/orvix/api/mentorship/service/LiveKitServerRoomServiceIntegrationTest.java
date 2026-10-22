package com.orvix.api.mentorship.service;

import io.livekit.server.AccessToken;
import io.livekit.server.RoomServiceClient;
import livekit.LivekitModels;
import org.junit.jupiter.api.BeforeAll;
import org.junit.jupiter.api.Test;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.wait.strategy.Wait;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Duration;
import java.util.Base64;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Runs the real {@link LiveKitServerRoomService} against a real LiveKit server (the official
 * {@code livekit/livekit-server} image in dev mode). This verifies the server-API integration
 * (room creation, metadata, participant calls, tokens, webhook signatures) without mocks.
 * It does not exercise audio/video; the browser two-client test in docs/engineering/ORVIX_MEET.md does.
 */
@Testcontainers
class LiveKitServerRoomServiceIntegrationTest {

    // LiveKit's documented dev credentials (--dev); not a secret.
    private static final String KEY = "devkey";
    private static final String SECRET = "secret";

    @Container
    static GenericContainer<?> livekit = new GenericContainer<>("livekit/livekit-server:v1.13.7")
            .withCommand("--dev", "--bind", "0.0.0.0")
            .withExposedPorts(7880)
            .waitingFor(Wait.forHttp("/").forPort(7880).withStartupTimeout(Duration.ofSeconds(60)));

    static LiveKitServerRoomService adapter;
    static RoomServiceClient sdk;

    @BeforeAll
    static void setUp() {
        String ws = "ws://" + livekit.getHost() + ":" + livekit.getMappedPort(7880);
        adapter = new LiveKitServerRoomService(KEY, SECRET, ws, null);
        sdk = RoomServiceClient.createClient(ws.replace("ws://", "http://"), KEY, SECRET);
    }

    private static LivekitModels.Room findRoom(String name) throws Exception {
        List<LivekitModels.Room> rooms = sdk.listRooms(List.of(name)).execute().body();
        return rooms == null || rooms.isEmpty() ? null : rooms.get(0);
    }

    @Test
    void ensureRoomCreatesTheRoomWithOrvixSettingsAndIsIdempotent() throws Exception {
        String room = OrvixMeetService.roomNameFor(UUID.randomUUID());
        adapter.ensureRoom(room);
        adapter.ensureRoom(room); // second call must not fail

        LivekitModels.Room created = findRoom(room);
        assertThat(created).isNotNull();
        assertThat(created.getMaxParticipants()).isEqualTo(2);
        assertThat(created.getEmptyTimeout()).isEqualTo(600);
    }

    @Test
    void lockIsWrittenToRoomMetadata() throws Exception {
        String room = OrvixMeetService.roomNameFor(UUID.randomUUID());
        adapter.ensureRoom(room);
        adapter.setRoomLocked(room, true);
        assertThat(findRoom(room).getMetadata()).isEqualTo("{\"locked\":true}");
        adapter.setRoomLocked(room, false);
        assertThat(findRoom(room).getMetadata()).isEqualTo("{\"locked\":false}");
    }

    @Test
    void actingOnAbsentParticipantsAndRoomsIsNotAnError() {
        String room = OrvixMeetService.roomNameFor(UUID.randomUUID());
        adapter.ensureRoom(room);
        String nobody = UUID.randomUUID().toString();

        assertThat(adapter.listParticipantIdentities(room)).isEmpty();
        adapter.removeParticipant(room, nobody);
        adapter.updatePublishPermissions(room, nobody, List.of("camera"));
        adapter.endRoom(room);
        adapter.endRoom(room); // already gone
    }

    @Test
    void endRoomDeletesTheRoom() throws Exception {
        String room = OrvixMeetService.roomNameFor(UUID.randomUUID());
        adapter.ensureRoom(room);
        adapter.endRoom(room);
        assertThat(findRoom(room)).isNull();
    }

    @Test
    void wrongCredentialsAreReportedAsAProviderError() {
        String ws = "ws://" + livekit.getHost() + ":" + livekit.getMappedPort(7880);
        LiveKitServerRoomService wrong = new LiveKitServerRoomService(KEY, "not-the-secret", ws, null);
        assertThatThrownBy(() -> wrong.ensureRoom("orvix-meet-x"))
                .isInstanceOf(MeetProviderException.class)
                .hasMessageNotContaining("not-the-secret");
    }

    @Test
    void connectionCheckPassesWithTheRightCredentialsOnly() {
        String ws = "ws://" + livekit.getHost() + ":" + livekit.getMappedPort(7880);
        adapter.checkConnection();
        assertThatThrownBy(() -> new LiveKitServerRoomService(KEY, "not-the-secret-not-the-secret-123", ws, null).checkConnection())
                .isInstanceOf(MeetProviderException.class)
                .hasMessageContaining("refused")
                .hasMessageNotContaining("not-the-secret");
        assertThatThrownBy(() -> new LiveKitServerRoomService(KEY, SECRET, "ws://127.0.0.1:1", null).checkConnection())
                .isInstanceOf(MeetProviderException.class)
                .hasMessageContaining("could not be reached");
    }

    @Test
    void unreachableServerIsReportedAsAProviderError() {
        LiveKitServerRoomService down = new LiveKitServerRoomService(KEY, SECRET, "ws://127.0.0.1:1", null);
        assertThatThrownBy(() -> down.ensureRoom("orvix-meet-x"))
                .isInstanceOf(MeetProviderException.class)
                .hasMessageContaining("could not be reached");
    }

    @Test
    void participantTokenCarriesTheScopedGrants() {
        String room = OrvixMeetService.roomNameFor(UUID.randomUUID());
        String identity = UUID.randomUUID().toString();
        String jwt = adapter.createParticipantToken(room, identity, "Alex Dev", "{\"role\":\"ENGINEER\"}",
                List.of("camera", "screen_share"), Duration.ofMinutes(10));

        String payload = new String(Base64.getUrlDecoder().decode(jwt.split("\\.")[1]), StandardCharsets.UTF_8);
        assertThat(payload).contains("\"sub\":\"" + identity + "\"");
        assertThat(payload).contains("\"room\":\"" + room + "\"");
        assertThat(payload).contains("\"roomJoin\":true");
        assertThat(payload).contains("\"canUpdateOwnMetadata\":false");
        assertThat(payload).contains("\"canPublishSources\":[\"camera\",\"screen_share\"]");
        assertThat(payload).doesNotContain("microphone");
        assertThat(payload).doesNotContain(SECRET + "\"");
    }

    @Test
    void webhookSignatureIsVerifiedAgainstTheBody() throws Exception {
        String body = "{\"event\":\"participant_joined\",\"id\":\"EV_1\",\"room\":{\"name\":\"orvix-meet-abc\"},"
                + "\"participant\":{\"identity\":\"u1\"},\"createdAt\":\"1700000000\"}";
        String signed = webhookToken(body, SECRET);

        LiveKitRoomService.MeetWebhookEvent event = adapter.verifyWebhook(body, signed);
        assertThat(event.event()).isEqualTo("participant_joined");
        assertThat(event.roomName()).isEqualTo("orvix-meet-abc");
        assertThat(event.participantIdentity()).isEqualTo("u1");

        // Tampered body, wrong secret, or no header: rejected.
        assertThatThrownBy(() -> adapter.verifyWebhook(body.replace("u1", "u2"), signed)).isInstanceOf(SecurityException.class);
        assertThatThrownBy(() -> adapter.verifyWebhook(body, webhookToken(body, "other-secret"))).isInstanceOf(SecurityException.class);
        assertThatThrownBy(() -> adapter.verifyWebhook(body, null)).isInstanceOf(SecurityException.class);
    }

    /** Builds the Authorization header LiveKit sends: a JWT signed with the API secret carrying sha256(body). */
    private static String webhookToken(String body, String secret) throws Exception {
        AccessToken t = new AccessToken(KEY, secret);
        t.setSha256(Base64.getEncoder().encodeToString(
                MessageDigest.getInstance("SHA-256").digest(body.getBytes(StandardCharsets.UTF_8))));
        return t.toJwt();
    }
}

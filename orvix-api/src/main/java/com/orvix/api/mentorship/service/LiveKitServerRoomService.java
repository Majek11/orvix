package com.orvix.api.mentorship.service;

import io.livekit.server.AccessToken;
import io.livekit.server.CanPublish;
import io.livekit.server.CanPublishData;
import io.livekit.server.CanPublishSources;
import io.livekit.server.CanSubscribe;
import io.livekit.server.CanUpdateOwnMetadata;
import io.livekit.server.RoomJoin;
import io.livekit.server.RoomName;
import io.livekit.server.RoomServiceClient;
import io.livekit.server.WebhookReceiver;
import jakarta.annotation.PostConstruct;
import livekit.LivekitModels;
import livekit.LivekitWebhook;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import retrofit2.Call;
import retrofit2.Response;

import java.io.IOException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.TimeUnit;

/**
 * {@link LiveKitRoomService} backed by a real LiveKit server (LiveKit Cloud or self-hosted), using
 * the official server SDK ({@code io.livekit:livekit-server}). Selected with
 * {@code orvix.meet.provider=livekit}.
 *
 * <p>The API secret never leaves this class: it signs participant tokens and authenticates the
 * server API calls, and it verifies incoming webhooks. Errors are reported as
 * {@link MeetProviderException} with a user-safe message; the provider's raw response is only logged
 * (and never contains the secret).
 */
@Service
@ConditionalOnProperty(name = "orvix.meet.provider", havingValue = "livekit")
public class LiveKitServerRoomService implements LiveKitRoomService {

    private static final Logger log = LoggerFactory.getLogger(LiveKitServerRoomService.class);

    /** How long LiveKit keeps an empty room before closing it. */
    private static final int EMPTY_TIMEOUT_SECONDS = 10 * 60;
    /** How long LiveKit keeps the room after the last participant leaves (covers reconnects). */
    private static final int DEPARTURE_TIMEOUT_SECONDS = 2 * 60;
    /** One engineer and one mentor per Orvix session. */
    private static final int MAX_PARTICIPANTS = 2;

    private static final Map<String, LivekitModels.TrackSource> SOURCES = Map.of(
            "microphone", LivekitModels.TrackSource.MICROPHONE,
            "camera", LivekitModels.TrackSource.CAMERA,
            "screen_share", LivekitModels.TrackSource.SCREEN_SHARE,
            "screen_share_audio", LivekitModels.TrackSource.SCREEN_SHARE_AUDIO);

    @Value("${orvix.meet.api-key:}")
    private String apiKey;

    @Value("${orvix.meet.api-secret:}")
    private String apiSecret;

    /** The URL browsers connect to, e.g. wss://your-project.livekit.cloud. */
    @Value("${orvix.meet.server-url:}")
    private String serverUrl;

    /** Optional separate URL for the server API; defaults to server-url with ws(s):// replaced by http(s)://. */
    @Value("${orvix.meet.api-url:}")
    private String apiUrl;

    @Value("${orvix.meet.provider-timeout:5s}")
    private Duration timeout = Duration.ofSeconds(5);

    private RoomServiceClient client;
    private WebhookReceiver webhookReceiver;

    public LiveKitServerRoomService() {}

    /** For tests: point the adapter at a given server without Spring property injection. */
    LiveKitServerRoomService(String apiKey, String apiSecret, String serverUrl, String apiUrl) {
        this.apiKey = apiKey;
        this.apiSecret = apiSecret;
        this.serverUrl = serverUrl;
        this.apiUrl = apiUrl;
        init();
    }

    @PostConstruct
    void init() {
        if (isBlank(apiKey) || isBlank(apiSecret) || isBlank(serverUrl)) {
            throw new IllegalStateException("orvix.meet.provider=livekit requires orvix.meet.api-key, "
                    + "orvix.meet.api-secret and orvix.meet.server-url");
        }
        if (!(serverUrl.startsWith("wss://") || serverUrl.startsWith("ws://"))) {
            throw new IllegalStateException("orvix.meet.server-url must be a ws:// or wss:// URL");
        }
        String host = isBlank(apiUrl) ? serverUrl.replaceFirst("^ws", "http") : apiUrl;
        long millis = timeout.toMillis();
        this.client = RoomServiceClient.create(host, apiKey, apiSecret, false, builder -> builder
                .connectTimeout(millis, TimeUnit.MILLISECONDS)
                .readTimeout(millis, TimeUnit.MILLISECONDS)
                .writeTimeout(millis, TimeUnit.MILLISECONDS));
        this.webhookReceiver = new WebhookReceiver(apiKey, apiSecret);
        log.info("[Meet] LiveKit provider configured (server API host {})", host);
    }

    @Override
    public boolean isProviderEnabled() {
        return true;
    }

    @Override
    public String providerName() {
        return "livekit";
    }

    @Override
    public String clientUrl() {
        return serverUrl;
    }

    @Override
    public String createParticipantToken(String roomName, String identity, String displayName, String metadata,
                                         List<String> publishSources, Duration ttl) {
        AccessToken token = new AccessToken(apiKey, apiSecret);
        token.setIdentity(identity);
        token.setName(displayName);
        token.setMetadata(metadata);
        token.setTtl(ttl.toMillis());
        token.addGrants(
                new RoomJoin(true),
                new RoomName(roomName),
                new CanSubscribe(true),
                new CanPublishData(true),
                new CanPublish(!publishSources.isEmpty()),
                new CanPublishSources(publishSources),
                // Metadata carries the server-assigned role; participants must not be able to rewrite it.
                new CanUpdateOwnMetadata(false));
        return token.toJwt();
    }

    @Override
    public void ensureRoom(String roomName) {
        // CreateRoom is idempotent in LiveKit: an existing room is returned unchanged.
        execute("create the meeting room", client.createRoom(roomName, EMPTY_TIMEOUT_SECONDS, MAX_PARTICIPANTS,
                null, null, null, null, null, DEPARTURE_TIMEOUT_SECONDS), false);
    }

    @Override
    public Set<String> listParticipantIdentities(String roomName) {
        List<LivekitModels.ParticipantInfo> participants =
                execute("list meeting participants", client.listParticipants(roomName), true);
        Set<String> identities = new LinkedHashSet<>();
        if (participants != null) {
            for (LivekitModels.ParticipantInfo p : participants) identities.add(p.getIdentity());
        }
        return identities;
    }

    @Override
    public void updatePublishPermissions(String roomName, String identity, List<String> allowedSources) {
        List<LivekitModels.TrackSource> allowed = new ArrayList<>();
        for (String s : allowedSources) {
            LivekitModels.TrackSource src = SOURCES.get(s);
            if (src != null) allowed.add(src);
        }
        LivekitModels.ParticipantPermission permission = LivekitModels.ParticipantPermission.newBuilder()
                .setCanSubscribe(true)
                .setCanPublishData(true)
                .setCanPublish(!allowed.isEmpty())
                .addAllCanPublishSources(allowed)
                .build();
        LivekitModels.ParticipantInfo info = execute("update the participant's permissions",
                client.updateParticipant(roomName, identity, null, null, permission), true);
        if (info == null) return; // not connected: the restriction is applied through the next token

        // Read back: LiveKit can acknowledge an update without applying it while it is still
        // processing a previous permission change (seen in the two-browser test ~1.7 s after a mute).
        // Retry once; if it still does not match, report it so the host is not told it worked.
        if (!sourcesMatch(readPermissionSources(roomName, identity), allowed)) {
            sleepQuietly(500);
            execute("update the participant's permissions",
                    client.updateParticipant(roomName, identity, null, null, permission), true);
            java.util.Set<LivekitModels.TrackSource> current = readPermissionSources(roomName, identity);
            if (current != null && !sourcesMatch(current, allowed)) {
                log.warn("[Meet] Permission update not applied by LiveKit for {} in {} (have {}, want {})",
                        identity, roomName, current, allowed);
                throw new MeetProviderException("The meeting server did not apply the change.");
            }
        }

        // Mute any already-published track whose source is no longer allowed.
        for (LivekitModels.TrackInfo track : info.getTracksList()) {
            if (!allowed.contains(track.getSource()) && !track.getMuted()) {
                execute("mute the participant's track",
                        client.mutePublishedTrack(roomName, identity, track.getSid(), true), true);
            }
        }
    }

    /** The participant's current publish sources, or null if they are no longer connected. */
    private java.util.Set<LivekitModels.TrackSource> readPermissionSources(String roomName, String identity) {
        LivekitModels.ParticipantInfo current = execute("read the participant's permissions",
                client.getParticipant(roomName, identity), true);
        return current == null ? null : new java.util.HashSet<>(current.getPermission().getCanPublishSourcesList());
    }

    private static boolean sourcesMatch(java.util.Set<LivekitModels.TrackSource> current, List<LivekitModels.TrackSource> wanted) {
        return current == null || current.equals(new java.util.HashSet<>(wanted));
    }

    private static void sleepQuietly(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    @Override
    public void removeParticipant(String roomName, String identity) {
        // revokeTokenTs = now: tokens issued to this identity before this moment are rejected by the
        // server, so a removed participant cannot reconnect with a token they already hold.
        execute("disconnect the participant",
                client.removeParticipant(roomName, identity, System.currentTimeMillis()), true);
    }

    @Override
    public void setRoomLocked(String roomName, boolean locked) {
        execute("update the room lock", client.updateRoomMetadata(roomName, "{\"locked\":" + locked + "}"), true);
    }

    @Override
    public void endRoom(String roomName) {
        execute("end the meeting room", client.deleteRoom(roomName), true);
    }

    @Override
    public void checkConnection() {
        execute("reach the meeting server", client.listRooms(), false);
    }

    @Override
    public MeetWebhookEvent verifyWebhook(String body, String authorizationHeader) {
        if (isBlank(authorizationHeader)) {
            throw new SecurityException("Missing webhook signature.");
        }
        // LiveKit sends the signed JWT as the raw Authorization header; tolerate a Bearer prefix.
        String jwt = authorizationHeader.startsWith("Bearer ") ? authorizationHeader.substring(7) : authorizationHeader;
        LivekitWebhook.WebhookEvent event;
        try {
            event = webhookReceiver.receive(body, jwt);
        } catch (RuntimeException e) {
            throw new SecurityException("Invalid webhook signature.");
        }
        return new MeetWebhookEvent(
                event.getId(),
                event.getEvent(),
                event.hasRoom() ? event.getRoom().getName() : null,
                event.hasParticipant() ? event.getParticipant().getIdentity() : null,
                event.getCreatedAt());
    }

    /**
     * Runs a provider call. A 404 (room or participant not present) is returned as null when
     * {@code notFoundIsOk}; any other failure becomes a {@link MeetProviderException}.
     */
    private <T> T execute(String action, Call<T> call, boolean notFoundIsOk) {
        Response<T> response;
        try {
            response = call.execute();
        } catch (IOException e) {
            log.warn("[Meet] LiveKit call failed: could not {} ({})", action, e.getClass().getSimpleName());
            throw new MeetProviderException("The meeting server could not be reached to " + action + ".", e);
        }
        if (response.isSuccessful()) {
            return response.body();
        }
        if (response.code() == 404 && notFoundIsOk) {
            return null;
        }
        String detail = "";
        try (var err = response.errorBody()) {
            if (err != null) detail = err.string();
        } catch (IOException ignored) {
            // Detail is only for the log.
        }
        log.warn("[Meet] LiveKit call failed: could not {} (HTTP {}) {}", action, response.code(),
                detail.length() > 300 ? detail.substring(0, 300) : detail);
        throw new MeetProviderException("The meeting server refused to " + action + ".");
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}

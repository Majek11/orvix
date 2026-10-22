package com.orvix.api.mentorship.service;

import java.time.Duration;
import java.util.List;
import java.util.Set;

/**
 * The media-provider seam for Orvix Meet.
 *
 * <p>The database is authoritative for who may be in a meeting: {@link OrvixMeetService} decides
 * whether a participant may get a token, and what they may publish. This interface is how those
 * decisions reach the media server: it mints the short-lived participant tokens, and it acts on
 * participants who are <em>already connected</em> (disconnect, revoke publish permission, delete
 * the room), which the token layer alone cannot do.
 *
 * <p>Two implementations exist: {@link LiveKitServerRoomService} (a real LiveKit server or LiveKit
 * Cloud, selected with {@code orvix.meet.provider=livekit}) and {@link NoopLiveKitRoomService} (no
 * provider configured). With no provider, Orvix reports that live meetings are unavailable instead of
 * issuing tokens for a server that does not exist.
 *
 * <p>Publish sources use LiveKit's names: {@code microphone}, {@code camera}, {@code screen_share},
 * {@code screen_share_audio}.
 */
public interface LiveKitRoomService {

    /** Whether a real media provider is configured. When false, no meeting tokens can be issued. */
    boolean isProviderEnabled();

    /** Short provider name for logs and API responses ("livekit" or "none"). */
    String providerName();

    /** The URL browsers connect to (wss:// in production). Null when no provider is configured. */
    String clientUrl();

    /**
     * Signs a participant access token that can join exactly {@code roomName} as {@code identity}.
     *
     * @throws MeetProviderException if no provider is configured
     */
    String createParticipantToken(String roomName, String identity, String displayName, String metadata,
                                  List<String> publishSources, Duration ttl);

    /**
     * Creates the room if it does not exist yet (idempotent), so its settings are ours rather than
     * the provider's auto-create defaults.
     */
    void ensureRoom(String roomName);

    /** Identities of the participants currently connected to the room (empty if the room is not running). */
    Set<String> listParticipantIdentities(String roomName);

    /**
     * Restricts what a connected participant may publish. Tracks from sources that are no longer
     * allowed are muted on the server. A participant who is not connected is not an error: the same
     * restriction is baked into every token they are issued afterwards.
     */
    void updatePublishPermissions(String roomName, String identity, List<String> allowedSources);

    /** Forcibly disconnects the participant. Not connected is not an error. */
    void removeParticipant(String roomName, String identity);

    /** Records the lock state in the room metadata so connected clients can display it. */
    void setRoomLocked(String roomName, boolean locked);

    /** Disconnects everyone and deletes the room. A room that is not running is not an error. */
    void endRoom(String roomName);

    /**
     * Verifies a provider webhook (signature and body hash) and returns the parsed event.
     *
     * @throws SecurityException if the signature or body hash is invalid
     * @throws MeetProviderException if no provider is configured
     */
    MeetWebhookEvent verifyWebhook(String body, String authorizationHeader);

    /**
     * Makes one authenticated, read-only call to the provider, so an administrator can confirm the
     * server URL and API credentials work before the first real meeting.
     *
     * @throws MeetProviderException if the provider is unreachable, refuses the credentials, or none is configured
     */
    default void checkConnection() {
        throw new MeetProviderException("Live meetings are unavailable: no media provider is configured on this server.");
    }

    /** A verified provider webhook, reduced to what Orvix acts on. */
    record MeetWebhookEvent(String id, String event, String roomName, String participantIdentity, long createdAt) {}
}

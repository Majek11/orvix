package com.orvix.api.mentorship.service;

/**
 * Provider-side (LiveKit server) enforcement seam for Orvix Meet host controls.
 *
 * <p>The security property that <em>must</em> hold is enforced by the database + token-issuance
 * layer in {@link OrvixMeetService} (a removed/restricted participant cannot obtain or re-obtain a
 * valid meeting token, and a locked/ended room refuses new tokens). This interface adds the second
 * line of defence: forcibly acting on an <em>already-connected</em> participant via the LiveKit
 * server API — which the token layer alone cannot do.
 *
 * <p>A no-op implementation ships by default because this environment has no reachable LiveKit
 * server or server credentials (the configured URL is a placeholder). Wiring the real
 * implementation (LiveKit server SDK: {@code RoomServiceClient.removeParticipant},
 * {@code mutePublishedTrack}, {@code updateParticipant} publish permissions,
 * {@code updateRoomMetadata} for lock, {@code deleteRoom} for end) is the remaining step once a
 * LiveKit deployment and credentials exist. See SECURITY_AUDIT.md (F8).
 */
public interface LiveKitRoomService {

    /** Whether a real provider is configured (false = DB/token enforcement only). */
    boolean isProviderEnabled();

    /** Force the participant's microphone track to be muted on the server. */
    void muteParticipant(String roomName, String participantIdentity);

    /** Force the participant's camera publication off on the server. */
    void disableCamera(String roomName, String participantIdentity);

    /** Forcibly disconnect the participant from the live room. */
    void removeParticipant(String roomName, String participantIdentity);

    /** Reflect the locked/unlocked state in provider room metadata (blocks new entry provider-side). */
    void setRoomLocked(String roomName, boolean locked);

    /** Terminate the room for all participants. */
    void endRoom(String roomName);
}

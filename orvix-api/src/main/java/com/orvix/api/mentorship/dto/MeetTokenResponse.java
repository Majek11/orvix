package com.orvix.api.mentorship.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Result of asking to join a meeting.
 *
 * @param admission {@code ADMITTED} (token, serverUrl and expiresAt are set) or
 *                  {@code WAITING_FOR_HOST} (the meeting is locked and the host has not admitted this
 *                  engineer yet; no token is issued; ask again in a few seconds)
 * @param participantIdentity the LiveKit identity of the caller (their user id)
 * @param otherParticipantIdentity the LiveKit identity of the other participant
 * @param publishSources the media sources this token may publish (host restrictions removed)
 */
public record MeetTokenResponse(
        UUID sessionId,
        String admission,
        String roomName,
        String serverUrl,
        String token,
        OffsetDateTime expiresAt,
        String participantRole,
        String participantName,
        String participantIdentity,
        String otherParticipantName,
        String otherParticipantRole,
        String otherParticipantIdentity,
        String topic,
        OffsetDateTime scheduledStart,
        OffsetDateTime scheduledEnd,
        boolean isHost,
        List<String> publishSources
) {}

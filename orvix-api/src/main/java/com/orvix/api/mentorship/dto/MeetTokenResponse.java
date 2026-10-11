package com.orvix.api.mentorship.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record MeetTokenResponse(
        UUID sessionId,
        String roomName,
        String serverUrl,
        String token,
        OffsetDateTime expiresAt,
        String participantRole,
        String participantName,
        String otherParticipantName,
        String otherParticipantRole,
        String topic,
        OffsetDateTime scheduledStart,
        OffsetDateTime scheduledEnd,
        boolean isOtherParticipantWaiting,
        boolean isHost
) {}

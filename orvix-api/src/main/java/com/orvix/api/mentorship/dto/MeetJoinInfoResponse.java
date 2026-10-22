package com.orvix.api.mentorship.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Everything the Meet lobby needs before joining. Issuing no token, it is safe to poll.
 *
 * @param mediaAvailable false when Meet is switched off or no media provider is configured; the
 *                       lobby must then say that live meetings are unavailable
 * @param unavailableReason user-facing reason when {@code mediaAvailable} is false
 * @param admission {@code OPEN}, {@code WAITING_FOR_HOST} (locked, not admitted), {@code REMOVED},
 *                  {@code ENDED} or {@code NOT_YET_OPEN} (outside the join window)
 * @param otherParticipantPresent whether the other participant is connected right now, according
 *                                to the media server; null when that is unknown
 */
public record MeetJoinInfoResponse(
        UUID sessionId,
        String sessionStatus,
        String topic,
        OffsetDateTime scheduledStart,
        OffsetDateTime scheduledEnd,
        OffsetDateTime joinOpensAt,
        boolean isHost,
        String participantRole,
        String participantName,
        String participantIdentity,
        String otherParticipantName,
        String otherParticipantRole,
        String otherParticipantIdentity,
        boolean meetLocked,
        boolean mediaAvailable,
        String mediaProvider,
        String unavailableReason,
        String admission,
        Boolean otherParticipantPresent
) {}

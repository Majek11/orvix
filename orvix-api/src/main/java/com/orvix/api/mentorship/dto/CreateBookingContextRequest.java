package com.orvix.api.mentorship.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record CreateBookingContextRequest(
        String topic,
        String context,
        UUID experienceId,
        String externalBookingId,
        OffsetDateTime scheduledStart,
        OffsetDateTime scheduledEnd,
        String timezone,
        String meetingUrl
) {}

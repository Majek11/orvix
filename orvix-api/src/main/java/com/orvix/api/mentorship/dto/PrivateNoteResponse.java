package com.orvix.api.mentorship.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record PrivateNoteResponse(
        UUID id,
        UUID sessionId,
        UUID mentorId,
        String notes,
        OffsetDateTime updatedAt
) {}

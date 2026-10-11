package com.orvix.api.incident.dto;

import com.orvix.api.incident.entity.IncidentNote;

import java.time.OffsetDateTime;
import java.util.UUID;

public record IncidentNoteDTO(
        UUID id,
        UUID incidentId,
        UUID userId,
        String content,
        String authorRole,
        OffsetDateTime createdAt
) {
    public static IncidentNoteDTO fromEntity(IncidentNote n) {
        return new IncidentNoteDTO(
                n.getId(),
                n.getIncidentId(),
                n.getUserId(),
                n.getContent(),
                n.getAuthorRole(),
                n.getCreatedAt()
        );
    }
}

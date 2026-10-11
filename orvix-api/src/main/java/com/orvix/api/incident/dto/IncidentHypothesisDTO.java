package com.orvix.api.incident.dto;

import com.orvix.api.incident.entity.HypothesisStatus;
import com.orvix.api.incident.entity.IncidentHypothesis;

import java.time.OffsetDateTime;
import java.util.UUID;

public record IncidentHypothesisDTO(
        UUID id,
        UUID incidentId,
        UUID userId,
        String statement,
        String evidenceReference,
        HypothesisStatus status,
        OffsetDateTime createdAt
) {
    public static IncidentHypothesisDTO fromEntity(IncidentHypothesis h) {
        return new IncidentHypothesisDTO(
                h.getId(),
                h.getIncidentId(),
                h.getUserId(),
                h.getStatement(),
                h.getEvidenceReference(),
                h.getStatus(),
                h.getCreatedAt()
        );
    }
}

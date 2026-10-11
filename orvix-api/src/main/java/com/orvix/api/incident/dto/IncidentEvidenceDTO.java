package com.orvix.api.incident.dto;

import com.orvix.api.incident.entity.EvidenceType;
import com.orvix.api.incident.entity.IncidentScenarioEvidence;

import java.util.UUID;

public record IncidentEvidenceDTO(
        UUID id,
        UUID scenarioId,
        EvidenceType evidenceType,
        String title,
        String content,
        int sortOrder
) {
    public static IncidentEvidenceDTO fromEntity(IncidentScenarioEvidence e) {
        return new IncidentEvidenceDTO(
                e.getId(),
                e.getScenarioId(),
                e.getEvidenceType(),
                e.getTitle(),
                e.getContent(),
                e.getSortOrder()
        );
    }
}

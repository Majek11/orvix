package com.orvix.api.incident.dto;

import com.orvix.api.incident.entity.IncidentPostmortem;

import java.time.OffsetDateTime;
import java.util.UUID;

public record IncidentPostmortemDTO(
        UUID id,
        UUID incidentId,
        UUID userId,
        String summary,
        String impactSummary,
        String timelineSummary,
        String rootCauseSummary,
        String mitigationSummary,
        String followUpActions,
        OffsetDateTime createdAt
) {
    public static IncidentPostmortemDTO fromEntity(IncidentPostmortem p) {
        return new IncidentPostmortemDTO(
                p.getId(),
                p.getIncidentId(),
                p.getUserId(),
                p.getSummary(),
                p.getImpactSummary(),
                p.getTimelineSummary(),
                p.getRootCauseSummary(),
                p.getMitigationSummary(),
                p.getFollowUpActions(),
                p.getCreatedAt()
        );
    }
}

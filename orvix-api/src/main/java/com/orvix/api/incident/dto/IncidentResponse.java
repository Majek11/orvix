package com.orvix.api.incident.dto;

import com.orvix.api.incident.entity.Incident;
import com.orvix.api.incident.entity.IncidentSeverity;
import com.orvix.api.incident.entity.IncidentStatus;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record IncidentResponse(
        UUID id,
        UUID userId,
        UUID scenarioId,
        UUID companyId,
        UUID productId,
        String scenarioTitle,
        IncidentStatus status,
        IncidentSeverity severity,
        String symptoms,
        String impact,
        String identifiedRootCause,
        String chosenMitigation,
        OffsetDateTime resolvedAt,
        OffsetDateTime createdAt,
        List<IncidentHypothesisDTO> hypotheses,
        List<IncidentNoteDTO> notes,
        IncidentPostmortemDTO postmortem,
        UUID permanentFixAssignmentId
) {
    public static IncidentResponse fromEntity(Incident incident, String scenarioTitle,
                                             List<IncidentHypothesisDTO> hypotheses,
                                             List<IncidentNoteDTO> notes,
                                             IncidentPostmortemDTO postmortem,
                                             UUID permanentFixAssignmentId) {
        return new IncidentResponse(
                incident.getId(),
                incident.getUserId(),
                incident.getScenarioId(),
                incident.getCompanyId(),
                incident.getProductId(),
                scenarioTitle,
                incident.getStatus(),
                incident.getSeverity(),
                incident.getSymptoms(),
                incident.getImpact(),
                incident.getIdentifiedRootCause(),
                incident.getChosenMitigation(),
                incident.getResolvedAt(),
                incident.getCreatedAt(),
                hypotheses,
                notes,
                postmortem,
                permanentFixAssignmentId
        );
    }
}

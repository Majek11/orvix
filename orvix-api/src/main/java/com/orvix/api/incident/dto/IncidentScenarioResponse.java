package com.orvix.api.incident.dto;

import com.orvix.api.incident.entity.IncidentScenario;
import com.orvix.api.incident.entity.IncidentSeverity;
import com.orvix.api.incident.entity.IncidentType;

import java.util.UUID;

public record IncidentScenarioResponse(
        UUID id,
        UUID companyId,
        UUID productId,
        String title,
        IncidentType incidentType,
        IncidentSeverity severity,
        String symptoms,
        String impact,
        UUID permanentFixAssignmentId,
        String learningObjectives
) {
    public static IncidentScenarioResponse fromEntity(IncidentScenario scenario) {
        return new IncidentScenarioResponse(
                scenario.getId(),
                scenario.getCompanyId(),
                scenario.getProductId(),
                scenario.getTitle(),
                scenario.getIncidentType(),
                scenario.getSeverity(),
                scenario.getSymptoms(),
                scenario.getImpact(),
                scenario.getPermanentFixAssignmentId(),
                scenario.getLearningObjectives()
        );
    }
}

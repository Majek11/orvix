package com.orvix.api.decision.dto;

import com.orvix.api.decision.entity.DecisionScenario;
import java.util.UUID;

public record DecisionScenarioResponse(
        UUID id,
        UUID companyId,
        String title,
        String category,
        String businessContext,
        String engineeringContext,
        String problem,
        String currentArchitecture,
        String constraints,
        String availableEvidence,
        String decisionOptions,
        String affectedSystems,
        String relevantCompetencies,
        String difficulty,
        String industry,
        boolean hasUserDecision
) {
    public static DecisionScenarioResponse fromEntity(DecisionScenario s, boolean hasUserDecision) {
        return new DecisionScenarioResponse(
                s.getId(),
                s.getCompanyId(),
                s.getTitle(),
                s.getCategory(),
                s.getBusinessContext(),
                s.getEngineeringContext(),
                s.getProblem(),
                s.getCurrentArchitecture(),
                s.getConstraints(),
                s.getAvailableEvidence(),
                s.getDecisionOptions(),
                s.getAffectedSystems(),
                s.getRelevantCompetencies(),
                s.getDifficulty(),
                s.getIndustry(),
                hasUserDecision
        );
    }
}

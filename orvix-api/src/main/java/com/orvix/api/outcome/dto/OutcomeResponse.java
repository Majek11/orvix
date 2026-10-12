package com.orvix.api.outcome.dto;

import com.orvix.api.outcome.entity.EngineeringOutcome;
import com.orvix.api.outcome.entity.OutcomeReflection;
import com.orvix.api.outcome.entity.OutcomeScenario;
import java.time.OffsetDateTime;
import java.util.UUID;

public record OutcomeResponse(
        UUID id,
        UUID userId,
        UUID decisionId,
        UUID companyId,
        UUID teamId,
        String status,
        String overallState,
        // Scenario context (safe fields only — no hidden expected answers)
        String scenarioTitle,
        String implementationDescription,
        // JSON strings passed as-is to client
        String observedMetrics,
        String secondaryEffects,
        OffsetDateTime revealedAt,
        OffsetDateTime completedAt,
        // Decision title for display
        String decisionTitle,
        ReflectionDTO reflection,
        String followUpNote,
        UUID followUpDecisionId,
        // The decision's scenario, so the client can link to /decisions/{scenarioId}
        UUID decisionScenarioId
) {
    public record ReflectionDTO(
            UUID id,
            String whatWentAsExpected,
            String whatSurprisedYou,
            String wrongAssumption,
            String underestimatedTradeOff,
            String wouldDecideSame,
            String whatWouldChange,
            OffsetDateTime createdAt
    ) {
        public static ReflectionDTO from(OutcomeReflection r) {
            return new ReflectionDTO(r.getId(), r.getWhatWentAsExpected(), r.getWhatSurprisedYou(),
                    r.getWrongAssumption(), r.getUnderestimatedTradeOff(), r.getWouldDecideSame(),
                    r.getWhatWouldChange(), r.getCreatedAt());
        }
    }

    public static OutcomeResponse from(EngineeringOutcome o, OutcomeScenario scenario,
                                        String decisionTitle, OutcomeReflection reflection,
                                        UUID decisionScenarioId) {
        return new OutcomeResponse(
                o.getId(), o.getUserId(), o.getDecisionId(), o.getCompanyId(), o.getTeamId(),
                o.getStatus(), o.getOverallState(),
                scenario.getTitle(), scenario.getImplementationDescription(),
                o.getObservedMetrics(), scenario.getSecondaryEffects(),
                o.getRevealedAt(), o.getCompletedAt(),
                decisionTitle,
                reflection != null ? ReflectionDTO.from(reflection) : null,
                o.getFollowUpNote(),
                o.getFollowUpDecisionId(),
                decisionScenarioId
        );
    }
}

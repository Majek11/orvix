package com.orvix.api.journey.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Full adaptive journey dashboard response.
 * Returned by GET /api/v1/engineer/journey
 */
public record AdaptiveJourneyResponse(
        UUID userId,
        CurrentFocusSection currentFocus,
        NextExperienceSection nextExperience,
        List<AlternativeExperience> alternatives,
        RecentProgressSection recentProgress,
        List<RecommendationHistoryItem> history
) {

    /** Which competency gap is currently the primary development target. */
    public record CurrentFocusSection(
            String competencyKey,
            String competencyName,
            String competencyCategory,
            String evidenceLevel,       // NO_EVIDENCE | LIMITED | DEVELOPING | REPEATED | STRONG
            String narrativeSummary     // human-readable explanation of the current focus
    ) {}

    /** The recommended next experience. */
    public record NextExperienceSection(
            UUID recommendationId,
            String scenarioSlug,
            String title,
            String type,
            String complexity,
            String context,
            String whyExplanation,
            List<String> targetCompetencies,
            String industry
    ) {}

    /** A lighter card for alternative scenarios the engineer can choose instead. */
    public record AlternativeExperience(
            UUID scenarioId,
            String slug,
            String title,
            String type,
            String complexity,
            List<String> targetCompetencies
    ) {}

    /** Competency deltas since last recommendation. */
    public record RecentProgressSection(
            List<CompetencyProgressItem> items,
            int totalEvidenceCount
    ) {}

    public record CompetencyProgressItem(
            String competencyKey,
            String competencyName,
            String currentLevel,
            int evidenceCount
    ) {}

    public record RecommendationHistoryItem(
            UUID id,
            String scenarioTitle,
            String scenarioType,
            String competencyFocus,
            String status,
            String reason,
            OffsetDateTime recommendedAt,
            OffsetDateTime actedAt
    ) {}
}

package com.orvix.api.journey.service;

import com.orvix.api.competency.dto.CompetencyProfileItemDTO;
import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Pure logic component — maps competency evidence levels to named strength tiers
 * and computes gap weights used by the RecommendationEngine.
 *
 * This component has zero database access. All inputs come from the caller.
 * It is fully deterministic and unit-testable without Spring context.
 */
@Component
public class EvidenceAnalyser {

    /**
     * Evidence strength tier exposed to the recommendation engine.
     * Maps directly from CompetencyAssessmentLevel but provides semantic labels
     * that match the product language ("no evidence", "limited", etc.)
     */
    public enum EvidenceTier {
        NO_EVIDENCE(4),    // NOT_OBSERVED → highest gap weight
        LIMITED(3),        // INTRODUCED
        DEVELOPING(2),     // DEVELOPING
        REPEATED(0),       // CAPABLE
        STRONG(-1);        // STRONG → penalise over-drilling

        /** Used by RecommendationEngine scoring — higher = more useful to address. */
        public final int gapWeight;

        EvidenceTier(int gapWeight) { this.gapWeight = gapWeight; }
    }

    /** Convert a CompetencyAssessmentLevel to its EvidenceTier. */
    public EvidenceTier toTier(CompetencyAssessmentLevel level) {
        return switch (level) {
            case NOT_OBSERVED -> EvidenceTier.NO_EVIDENCE;
            case INTRODUCED   -> EvidenceTier.LIMITED;
            case DEVELOPING   -> EvidenceTier.DEVELOPING;
            case CAPABLE      -> EvidenceTier.REPEATED;
            case STRONG       -> EvidenceTier.STRONG;
        };
    }

    /**
     * Parse a level string (from the prerequisites table) into
     * a CompetencyAssessmentLevel. Defaults to NOT_OBSERVED on unknown input.
     */
    public CompetencyAssessmentLevel parseLevel(String levelStr) {
        try {
            return CompetencyAssessmentLevel.valueOf(levelStr);
        } catch (IllegalArgumentException | NullPointerException e) {
            return CompetencyAssessmentLevel.NOT_OBSERVED;
        }
    }

    /**
     * Build a map of competency_key → CompetencyAssessmentLevel from the profile.
     * Keys not in the profile are treated as NOT_OBSERVED.
     */
    public Map<String, CompetencyAssessmentLevel> buildLevelMap(List<CompetencyProfileItemDTO> profile) {
        return profile.stream().collect(Collectors.toMap(
                CompetencyProfileItemDTO::key,
                CompetencyProfileItemDTO::currentLevel,
                (a, b) -> a
        ));
    }

    /**
     * Compute the gap score for a single scenario given the engineer's level map.
     * Score = sum of gapWeight for each competency the scenario develops.
     */
    public int computeScenarioGapScore(
            List<String> scenarioCompetencyKeys,
            Map<String, CompetencyAssessmentLevel> levelMap) {

        int score = 0;
        for (String key : scenarioCompetencyKeys) {
            CompetencyAssessmentLevel level = levelMap.getOrDefault(key, CompetencyAssessmentLevel.NOT_OBSERVED);
            score += toTier(level).gapWeight;
        }
        return score;
    }

    /**
     * Human-readable summary of an engineer's evidence tier for a competency.
     * Used in recommendation explanations.
     */
    public String narrativeTierLabel(CompetencyAssessmentLevel level) {
        return switch (level) {
            case NOT_OBSERVED -> "no evidence yet";
            case INTRODUCED   -> "limited evidence";
            case DEVELOPING   -> "developing evidence";
            case CAPABLE      -> "solid evidence";
            case STRONG       -> "strong evidence";
        };
    }

    /**
     * Returns a descriptive label for the current focus competency narrative,
     * suitable for inclusion in the CurrentFocusSection of the journey response.
     */
    public String buildFocusNarrative(String competencyName, CompetencyAssessmentLevel currentLevel,
                                       List<String> targetScenarioTypes) {
        String tierLabel = narrativeTierLabel(currentLevel);
        String experienceHint = targetScenarioTypes.isEmpty() ? "a relevant engineering challenge"
                : "a " + targetScenarioTypes.getFirst().toLowerCase().replace("_", " ") + " scenario";

        return String.format(
                "Your current development focus is %s. You have %s in this area. " +
                "Orvix has selected %s to help build evidence here.",
                competencyName, tierLabel, experienceHint);
    }
}

package com.orvix.api.journey.service;

import com.orvix.api.competency.dto.CompetencyProfileItemDTO;
import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import com.orvix.api.journey.entity.ExperienceScenario;
import com.orvix.api.journey.entity.ExperienceScenarioPrerequisite;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Deterministic recommendation algorithm.
 *
 * Input:  engineer's competency level map, available scenarios, context (industry, companyId, recentScenarios)
 * Output: ordered list of scored candidates, with the best-fit first.
 *
 * Algorithm (documented step by step, matches the VS-27 spec):
 *
 * 1. Score each scenario using EvidenceAnalyser gap weights.
 * 2. Filter out scenarios whose prerequisites are not met.
 * 3. Filter out scenarios recently recommended (last 5 recommendations) to avoid repetition.
 * 4. Boost score +2 if industry matches engineer's company industry.
 * 5. Boost score +1 if company_id matches engineer's enrolled company.
 * 6. On ties, prefer lower complexity (don't skip foundations).
 * 7. Select the top candidate. Remaining candidates become alternatives.
 *
 * This class is fully deterministic and has zero database access.
 * It is covered by unit tests without Spring context.
 */
@Component
public class RecommendationEngine {

    /** Internal complexity rank — used only for tie-breaking. Not exposed to the engineer. */
    private static final Map<String, Integer> COMPLEXITY_RANK = Map.of(
            "FOUNDATION", 1,
            "DEVELOPING",  2,
            "ADVANCED",    3,
            "LEADERSHIP",  4
    );

    private final EvidenceAnalyser analyser;

    public RecommendationEngine(EvidenceAnalyser analyser) {
        this.analyser = analyser;
    }

    /**
     * Encapsulates all context needed to run the recommendation algorithm.
     */
    public record EngineerContext(
            Map<String, CompetencyAssessmentLevel> levelMap,
            String enrolledIndustry,     // nullable — from company enrollment
            UUID enrolledCompanyId,      // nullable — from company enrollment
            Set<UUID> recentScenarioIds  // last 5 recommended scenario UUIDs
    ) {}

    /**
     * Scored and ranked recommendation candidate.
     */
    public record ScoredCandidate(
            ExperienceScenario scenario,
            int score,
            String primaryCompetencyGap // the highest-gap competency key for explanation
    ) {}

    /**
     * Run the recommendation algorithm.
     *
     * @param scenarios    all available scenarios from the catalog
     * @param context      engineer's current evidence context
     * @return             ordered list of candidates, best first; empty if nothing qualifies
     */
    public List<ScoredCandidate> rank(List<ExperienceScenario> scenarios, EngineerContext context) {
        List<ScoredCandidate> candidates = new ArrayList<>();

        for (ExperienceScenario scenario : scenarios) {
            // Step 2: filter out scenarios whose prerequisites are not met
            if (!prerequisitesMet(scenario, context.levelMap())) {
                continue;
            }

            // Step 3: filter scenarios recently seen (avoids repetition)
            if (context.recentScenarioIds().contains(scenario.getId())) {
                continue;
            }

            // Step 1: base gap score
            int score = analyser.computeScenarioGapScore(scenario.getCompetencyKeys(), context.levelMap());

            // Step 4: industry boost
            if (context.enrolledIndustry() != null
                    && context.enrolledIndustry().equalsIgnoreCase(scenario.getIndustry())) {
                score += 2;
            }

            // Step 5: company boost
            if (context.enrolledCompanyId() != null
                    && context.enrolledCompanyId().equals(scenario.getCompanyId())) {
                score += 1;
            }

            // Identify the primary competency gap for explanation text
            String primaryGap = findPrimaryGapCompetency(scenario.getCompetencyKeys(), context.levelMap());

            candidates.add(new ScoredCandidate(scenario, score, primaryGap));
        }

        // Step 6: sort by score descending; on tie, prefer lower complexity
        candidates.sort(Comparator
                .comparingInt(ScoredCandidate::score).reversed()
                .thenComparingInt(c -> complexityRank(c.scenario().getComplexity()))
        );

        return candidates;
    }

    /**
     * Generate a human-readable explanation of why this scenario was recommended.
     * Template-driven — grounded in actual competency evidence.
     */
    public String generateExplanation(ScoredCandidate candidate, Map<String, CompetencyAssessmentLevel> levelMap,
                                      List<CompetencyProfileItemDTO> profile) {
        ExperienceScenario scenario = candidate.scenario();
        List<String> competencyKeys = scenario.getCompetencyKeys();

        // Find the top two weakest competencies this scenario addresses
        List<String> weakest = competencyKeys.stream()
                .sorted(Comparator.comparingInt(key ->
                        levelMap.getOrDefault(key, CompetencyAssessmentLevel.NOT_OBSERVED).getRank()))
                .limit(2)
                .collect(Collectors.toList());

        // Describe the engineer's current strengths (CAPABLE or above)
        List<String> strengths = profile.stream()
                .filter(p -> p.currentLevel().isAtLeast(CompetencyAssessmentLevel.CAPABLE))
                .map(CompetencyProfileItemDTO::name)
                .limit(2)
                .collect(Collectors.toList());

        StringBuilder explanation = new StringBuilder();

        if (!strengths.isEmpty()) {
            explanation.append("You have demonstrated ")
                    .append(String.join(" and ", strengths))
                    .append(". ");
        }

        if (!weakest.isEmpty()) {
            explanation.append("Your evidence in ");
            List<String> weakestLabels = weakest.stream().map(key -> {
                CompetencyAssessmentLevel level = levelMap.getOrDefault(key, CompetencyAssessmentLevel.NOT_OBSERVED);
                String name = profile.stream()
                        .filter(p -> p.key().equals(key))
                        .map(CompetencyProfileItemDTO::name)
                        .findFirst().orElse(key);
                return name + " (" + analyser.narrativeTierLabel(level) + ")";
            }).collect(Collectors.toList());
            explanation.append(String.join(" and ", weakestLabels)).append(" is limited. ");
        }

        explanation.append("\"").append(scenario.getTitle()).append("\" will directly challenge ");
        if (weakest.size() > 1) {
            explanation.append("both of these areas.");
        } else if (!weakest.isEmpty()) {
            String name = profile.stream()
                    .filter(p -> p.key().equals(weakest.getFirst()))
                    .map(CompetencyProfileItemDTO::name)
                    .findFirst().orElse(weakest.getFirst());
            explanation.append(name).append(".");
        } else {
            explanation.append("your engineering judgment.");
        }

        return explanation.toString();
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private boolean prerequisitesMet(ExperienceScenario scenario,
                                     Map<String, CompetencyAssessmentLevel> levelMap) {
        for (ExperienceScenarioPrerequisite prereq : scenario.getPrerequisites()) {
            CompetencyAssessmentLevel required = analyser.parseLevel(prereq.getMinLevel());
            CompetencyAssessmentLevel current = levelMap.getOrDefault(
                    prereq.getCompetencyKey(), CompetencyAssessmentLevel.NOT_OBSERVED);
            if (!current.isAtLeast(required)) {
                return false;
            }
        }
        return true;
    }

    private String findPrimaryGapCompetency(List<String> keys,
                                             Map<String, CompetencyAssessmentLevel> levelMap) {
        return keys.stream()
                .min(Comparator.comparingInt(
                        key -> levelMap.getOrDefault(key, CompetencyAssessmentLevel.NOT_OBSERVED).getRank()))
                .orElse(keys.isEmpty() ? null : keys.getFirst());
    }

    private int complexityRank(String complexity) {
        return COMPLEXITY_RANK.getOrDefault(complexity, 99);
    }
}

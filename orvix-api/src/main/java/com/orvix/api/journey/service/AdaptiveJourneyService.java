package com.orvix.api.journey.service;

import com.orvix.api.competency.dto.CompetencyProfileItemDTO;
import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import com.orvix.api.competency.service.CompetencyService;
import com.orvix.api.journey.dto.AdaptiveJourneyResponse;
import com.orvix.api.journey.dto.NextExperienceResponse;
import com.orvix.api.journey.entity.ExperienceScenario;
import com.orvix.api.journey.entity.RecommendationFeedback;
import com.orvix.api.journey.entity.RecommendationHistory;
import com.orvix.api.journey.repository.ExperienceScenarioRepository;
import com.orvix.api.journey.repository.RecommendationFeedbackRepository;
import com.orvix.api.journey.repository.RecommendationHistoryRepository;
import com.orvix.api.simulation.catalog.entity.CompanyEnrollment;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Orchestrates the Adaptive Engineering Journey.
 *
 * Responsibilities:
 * - Load all context (competency profile, company, enrollment, preferences)
 * - Invoke RecommendationEngine to rank scenarios
 * - Persist recommendation history
 * - Assemble the full AdaptiveJourneyResponse
 * - Handle skip / start / feedback actions
 *
 * The recommendation logic itself lives in RecommendationEngine (deterministic, pure).
 */
@Service
public class AdaptiveJourneyService {

    private final CompetencyService competencyService;
    private final ExperienceScenarioRepository scenarioRepository;
    private final RecommendationHistoryRepository historyRepository;
    private final RecommendationFeedbackRepository feedbackRepository;
    private final CompanyEnrollmentRepository enrollmentRepository;
    private final CompanyRepository companyRepository;
    private final RecommendationEngine engine;
    private final EvidenceAnalyser analyser;

    public AdaptiveJourneyService(
            CompetencyService competencyService,
            ExperienceScenarioRepository scenarioRepository,
            RecommendationHistoryRepository historyRepository,
            RecommendationFeedbackRepository feedbackRepository,
            CompanyEnrollmentRepository enrollmentRepository,
            CompanyRepository companyRepository,
            RecommendationEngine engine,
            EvidenceAnalyser analyser) {
        this.competencyService = competencyService;
        this.scenarioRepository = scenarioRepository;
        this.historyRepository = historyRepository;
        this.feedbackRepository = feedbackRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.companyRepository = companyRepository;
        this.engine = engine;
        this.analyser = analyser;
    }

    // ─── Primary endpoints ────────────────────────────────────────────────────

    /**
     * Full dashboard payload for GET /api/v1/engineer/journey
     */
    @Transactional
    public AdaptiveJourneyResponse getJourney(UUID userId) {
        var profile = competencyService.getEngineerProfile(userId);
        var levelMap = analyser.buildLevelMap(profile.allCompetencies());
        var context = buildContext(userId, levelMap);
        var scenarios = scenarioRepository.findAll();
        var ranked = engine.rank(scenarios, context);

        // Current focus — the primary competency gap targeted by the best recommendation
        AdaptiveJourneyResponse.CurrentFocusSection currentFocus = buildCurrentFocus(ranked, levelMap, profile.allCompetencies());

        // Next experience — persist if no active recommendation exists
        AdaptiveJourneyResponse.NextExperienceSection nextSection = null;
        List<AdaptiveJourneyResponse.AlternativeExperience> alternatives = new ArrayList<>();

        if (!ranked.isEmpty()) {
            var best = ranked.getFirst();
            RecommendationHistory active = ensureActiveRecommendation(userId, best, levelMap, profile.allCompetencies());

            nextSection = new AdaptiveJourneyResponse.NextExperienceSection(
                    active.getId(),
                    best.scenario().getSlug(),
                    best.scenario().getTitle(),
                    best.scenario().getType(),
                    best.scenario().getComplexity(),
                    best.scenario().getContext(),
                    active.getReason(),
                    best.scenario().getCompetencyKeys(),
                    best.scenario().getIndustry()
            );

            // Alternatives — next 3 ranked candidates (excluding the top pick)
            alternatives = ranked.stream().skip(1).limit(3)
                    .map(c -> new AdaptiveJourneyResponse.AlternativeExperience(
                            c.scenario().getId(),
                            c.scenario().getSlug(),
                            c.scenario().getTitle(),
                            c.scenario().getType(),
                            c.scenario().getComplexity(),
                            c.scenario().getCompetencyKeys()))
                    .collect(Collectors.toList());
        }

        // Recent progress — all competencies with evidence count
        var recentProgress = new AdaptiveJourneyResponse.RecentProgressSection(
                profile.allCompetencies().stream()
                        .filter(c -> c.currentLevel() != CompetencyAssessmentLevel.NOT_OBSERVED || c.evidenceCount() > 0)
                        .map(c -> new AdaptiveJourneyResponse.CompetencyProgressItem(
                                c.key(), c.name(), c.currentLevel().name(), c.evidenceCount()))
                        .collect(Collectors.toList()),
                profile.totalEvidenceCount()
        );

        // History — most recent 10
        var history = historyRepository.findByUserIdOrderByRecommendedAtDesc(userId).stream()
                .limit(10)
                .map(r -> {
                    ExperienceScenario s = scenarioRepository.findById(r.getScenarioId()).orElse(null);
                    return new AdaptiveJourneyResponse.RecommendationHistoryItem(
                            r.getId(),
                            s != null ? s.getTitle() : "Unknown",
                            s != null ? s.getType() : null,
                            r.getCompetencyFocus(),
                            r.getStatus(),
                            r.getReason(),
                            r.getRecommendedAt(),
                            r.getActedAt()
                    );
                })
                .collect(Collectors.toList());

        return new AdaptiveJourneyResponse(
                userId, currentFocus, nextSection, alternatives, recentProgress, history);
    }

    /**
     * Slim next-experience payload for GET /api/v1/engineer/journey/next
     * Also used by the record page summary card.
     */
    @Transactional
    public Optional<NextExperienceResponse> getNextExperience(UUID userId) {
        // Return existing active recommendation if available
        Optional<RecommendationHistory> existing = historyRepository.findActiveRecommendation(userId);
        if (existing.isPresent()) {
            RecommendationHistory rec = existing.get();
            ExperienceScenario scenario = scenarioRepository.findById(rec.getScenarioId()).orElse(null);
            if (scenario != null) {
                return Optional.of(toNextExperienceResponse(rec, scenario, true));
            }
        }

        // Generate a fresh recommendation
        var profile = competencyService.getEngineerProfile(userId);
        var levelMap = analyser.buildLevelMap(profile.allCompetencies());
        var context = buildContext(userId, levelMap);
        var ranked = engine.rank(scenarioRepository.findAll(), context);

        if (ranked.isEmpty()) return Optional.empty();

        var best = ranked.getFirst();
        String explanation = engine.generateExplanation(best, levelMap, profile.allCompetencies());
        RecommendationHistory rec = historyRepository.save(
                new RecommendationHistory(userId, best.scenario().getId(), explanation, best.primaryCompetencyGap()));

        return Optional.of(toNextExperienceResponse(rec, best.scenario(), false));
    }

    /**
     * Engineer marks the recommendation as started.
     * POST /api/v1/engineer/journey/recommendation/{id}/start
     */
    @Transactional
    public void markStarted(UUID userId, UUID recommendationId) {
        historyRepository.findById(recommendationId).ifPresent(rec -> {
            if (rec.getUserId().equals(userId) && "PENDING".equals(rec.getStatus())) {
                rec.setStatus("STARTED");
                rec.setActedAt(OffsetDateTime.now());
                historyRepository.save(rec);
            }
        });
    }

    /**
     * Engineer skips the recommendation.
     * POST /api/v1/engineer/journey/recommendation/{id}/skip
     * Skipped recommendations do NOT become negative signals.
     */
    @Transactional
    public void skipRecommendation(UUID userId, UUID recommendationId) {
        historyRepository.findById(recommendationId).ifPresent(rec -> {
            if (rec.getUserId().equals(userId)
                    && ("PENDING".equals(rec.getStatus()) || "STARTED".equals(rec.getStatus()))) {
                rec.setStatus("SKIPPED");
                rec.setActedAt(OffsetDateTime.now());
                historyRepository.save(rec);
            }
        });
    }

    /**
     * Engineer submits feedback on a recommendation.
     * POST /api/v1/engineer/journey/recommendation/{id}/feedback
     */
    @Transactional
    public void submitFeedback(UUID userId, UUID recommendationId, String signal) {
        // Validate the recommendation belongs to this user
        historyRepository.findById(recommendationId).ifPresent(rec -> {
            if (!rec.getUserId().equals(userId)) return;
            // One feedback per recommendation per user
            if (!feedbackRepository.existsByRecommendationIdAndUserId(recommendationId, userId)) {
                feedbackRepository.save(new RecommendationFeedback(recommendationId, userId, signal));
            }
        });
    }

    // ─── Private helpers ──────────────────────────────────────────────────────

    private RecommendationEngine.EngineerContext buildContext(UUID userId,
                                                              Map<String, CompetencyAssessmentLevel> levelMap) {
        // Company context from enrollment
        String industry = null;
        UUID companyId = null;
        Optional<CompanyEnrollment> enrollment = enrollmentRepository.findFirstByUserIdOrderByEnrolledAtDesc(userId);
        if (enrollment.isPresent()) {
            companyId = enrollment.get().getCompanyId();
            Company company = companyRepository.findById(companyId).orElse(null);
            if (company != null) {
                industry = company.getIndustry();
            }
        }

        // Recently seen scenarios (last 5) to prevent repetition
        Set<UUID> recentIds = new HashSet<>(historyRepository.findRecentlyRecommendedScenarioIds(userId));

        return new RecommendationEngine.EngineerContext(levelMap, industry, companyId, recentIds);
    }

    private RecommendationHistory ensureActiveRecommendation(UUID userId,
                                                              RecommendationEngine.ScoredCandidate best,
                                                              Map<String, CompetencyAssessmentLevel> levelMap,
                                                              List<CompetencyProfileItemDTO> profile) {
        // Return existing PENDING recommendation for this scenario if present
        return historyRepository.findActiveRecommendation(userId)
                .filter(r -> r.getScenarioId().equals(best.scenario().getId()))
                .orElseGet(() -> {
                    String explanation = engine.generateExplanation(best, levelMap, profile);
                    return historyRepository.save(
                            new RecommendationHistory(userId, best.scenario().getId(),
                                    explanation, best.primaryCompetencyGap()));
                });
    }

    private AdaptiveJourneyResponse.CurrentFocusSection buildCurrentFocus(
            List<RecommendationEngine.ScoredCandidate> ranked,
            Map<String, CompetencyAssessmentLevel> levelMap,
            List<CompetencyProfileItemDTO> profile) {

        if (ranked.isEmpty()) {
            return new AdaptiveJourneyResponse.CurrentFocusSection(
                    null, "General Engineering", "Foundation",
                    EvidenceAnalyser.EvidenceTier.NO_EVIDENCE.name(),
                    "Complete your first engineering experience to start building evidence.");
        }

        String focusKey = ranked.getFirst().primaryCompetencyGap();
        CompetencyAssessmentLevel focusLevel = levelMap.getOrDefault(
                focusKey, CompetencyAssessmentLevel.NOT_OBSERVED);

        CompetencyProfileItemDTO focusItem = profile.stream()
                .filter(p -> p.key().equals(focusKey))
                .findFirst().orElse(null);

        String focusName = focusItem != null ? focusItem.name() : focusKey;
        String focusCategory = focusItem != null ? focusItem.category() : "Engineering";

        List<String> types = ranked.stream().limit(3)
                .map(c -> c.scenario().getType()).distinct().collect(Collectors.toList());

        String narrative = analyser.buildFocusNarrative(focusName, focusLevel, types);
        EvidenceAnalyser.EvidenceTier tier = analyser.toTier(focusLevel);

        return new AdaptiveJourneyResponse.CurrentFocusSection(
                focusKey, focusName, focusCategory, tier.name(), narrative);
    }

    private NextExperienceResponse toNextExperienceResponse(RecommendationHistory rec,
                                                             ExperienceScenario scenario,
                                                             boolean isExisting) {
        return new NextExperienceResponse(
                rec.getId(),
                scenario.getSlug(),
                scenario.getTitle(),
                scenario.getType(),
                scenario.getComplexity(),
                scenario.getContext(),
                rec.getReason(),
                scenario.getCompetencyKeys(),
                rec.getCompetencyFocus(),
                scenario.getIndustry(),
                isExisting
        );
    }
}

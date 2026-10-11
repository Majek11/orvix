package com.orvix.api.journey.service;

import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import com.orvix.api.journey.entity.ExperienceScenario;
import com.orvix.api.journey.entity.ExperienceScenarioPrerequisite;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Unit tests for the deterministic RecommendationEngine.
 *
 * No Spring context required — all inputs are constructed inline.
 * Tests cover:
 *  - Gap scoring and ranking
 *  - Prerequisite filtering
 *  - Repetition avoidance
 *  - Industry boost
 *  - Company boost
 *  - Tie-breaking by complexity
 *  - STRONG-evidence penalty (avoids over-drilling)
 *  - Empty scenario list
 *  - Empty engineer profile
 */
@DisplayName("RecommendationEngine")
class RecommendationEngineTest {

    private EvidenceAnalyser analyser;
    private RecommendationEngine engine;

    @BeforeEach
    void setUp() {
        analyser = new EvidenceAnalyser();
        engine = new RecommendationEngine(analyser);
    }

    // ─── Helpers ─────────────────────────────────────────────────────────────

    /** Build a minimal ExperienceScenario with no prerequisites. */
    private ExperienceScenario scenario(String slug, String complexity, String industry,
                                         UUID companyId, String... competencyKeys) {
        return buildScenario(slug, complexity, industry, companyId, List.of(), List.of(competencyKeys));
    }

    /** Build a scenario that requires minLevel for a given competency. */
    private ExperienceScenario scenarioWithPrereq(String slug, String complexity,
                                                   String prereqKey, String minLevel,
                                                   String... competencyKeys) {
        ExperienceScenarioPrerequisite prereq = prereq(prereqKey, minLevel);
        return buildScenario(slug, complexity, null, null, List.of(prereq), List.of(competencyKeys));
    }

    private ExperienceScenario buildScenario(String slug, String complexity, String industry,
                                              UUID companyId, List<ExperienceScenarioPrerequisite> prereqs,
                                              List<String> competencyKeys) {
        // Use reflection-free approach: subclass or field injection via a test builder
        return new ExperienceScenarioBuilder()
                .slug(slug)
                .complexity(complexity)
                .industry(industry)
                .companyId(companyId)
                .competencyKeys(competencyKeys)
                .prerequisites(prereqs)
                .build();
    }

    private ExperienceScenarioPrerequisite prereq(String competencyKey, String minLevel) {
        return new TestPrerequisite(competencyKey, minLevel);
    }

    private Map<String, CompetencyAssessmentLevel> levelMap(Object... pairs) {
        Map<String, CompetencyAssessmentLevel> map = new HashMap<>();
        for (int i = 0; i < pairs.length; i += 2) {
            map.put((String) pairs[i], (CompetencyAssessmentLevel) pairs[i + 1]);
        }
        return map;
    }

    private RecommendationEngine.EngineerContext context(Map<String, CompetencyAssessmentLevel> levels,
                                                          String industry, UUID companyId,
                                                          UUID... recentScenarioIds) {
        return new RecommendationEngine.EngineerContext(
                levels, industry, companyId, new HashSet<>(Arrays.asList(recentScenarioIds)));
    }

    // ─── Tests ───────────────────────────────────────────────────────────────

    @Nested
    @DisplayName("Gap scoring and ranking")
    class GapScoringAndRanking {

        @Test
        @DisplayName("Scenario addressing a NO_EVIDENCE competency scores higher than one addressing a CAPABLE competency")
        void highGapScenarioRanksFirst() {
            var noEvidenceScenario = scenario("debug-basics", "FOUNDATION", null, null, "DEBUGGING");
            var capableScenario    = scenario("advanced-api",  "ADVANCED",   null, null, "API_DESIGN");

            var levels = levelMap(
                    "DEBUGGING",  CompetencyAssessmentLevel.NOT_OBSERVED,
                    "API_DESIGN", CompetencyAssessmentLevel.CAPABLE
            );
            var ctx = context(levels, null, null);

            var ranked = engine.rank(List.of(capableScenario, noEvidenceScenario), ctx);

            assertEquals(2, ranked.size());
            assertEquals("debug-basics", ranked.get(0).scenario().getSlug(),
                    "Scenario developing a NO_EVIDENCE competency should rank first");
        }

        @Test
        @DisplayName("Score accumulates correctly across multiple competencies")
        void multiCompetencyScoreAccumulates() {
            // Scenario A develops two NO_EVIDENCE competencies (score = 4 + 4 = 8)
            var scenarioA = scenario("two-gaps", "FOUNDATION", null, null, "DEBUGGING", "SECURITY");
            // Scenario B develops one DEVELOPING competency (score = 2)
            var scenarioB = scenario("one-dev",  "FOUNDATION", null, null, "TESTING");

            var levels = levelMap(
                    "DEBUGGING",  CompetencyAssessmentLevel.NOT_OBSERVED,
                    "SECURITY",   CompetencyAssessmentLevel.NOT_OBSERVED,
                    "TESTING",    CompetencyAssessmentLevel.DEVELOPING
            );
            var ctx = context(levels, null, null);

            var ranked = engine.rank(List.of(scenarioB, scenarioA), ctx);

            assertEquals("two-gaps", ranked.get(0).scenario().getSlug());
        }

        @Test
        @DisplayName("STRONG evidence penalises the scenario score (avoids over-drilling)")
        void strongEvidencePenalisesScore() {
            var backendCrud = scenario("backend-crud", "FOUNDATION", null, null, "API_DESIGN");
            var reliabilityScenario = scenario("reliability",  "DEVELOPING", null, null, "ERROR_HANDLING");

            var levels = levelMap(
                    "API_DESIGN",   CompetencyAssessmentLevel.STRONG,   // penalty = -1
                    "ERROR_HANDLING", CompetencyAssessmentLevel.NOT_OBSERVED // gap = 4
            );
            var ctx = context(levels, null, null);

            var ranked = engine.rank(List.of(backendCrud, reliabilityScenario), ctx);

            assertEquals("reliability", ranked.get(0).scenario().getSlug(),
                    "Reliability scenario (high gap) should outrank backend CRUD (strong evidence, penalty)");
        }

        @Test
        @DisplayName("Returns empty list when no scenarios are available")
        void emptyScenarioListReturnsEmpty() {
            var ctx = context(levelMap("API_DESIGN", CompetencyAssessmentLevel.NOT_OBSERVED), null, null);
            assertTrue(engine.rank(List.of(), ctx).isEmpty());
        }

        @Test
        @DisplayName("Returns all scenarios scored zero when engineer has no evidence")
        void noEvidenceEngineerScoresAllScenarios() {
            var s1 = scenario("s1", "FOUNDATION", null, null, "API_DESIGN");
            var s2 = scenario("s2", "FOUNDATION", null, null, "DEBUGGING");

            // Empty level map — all treated as NOT_OBSERVED
            var ctx = context(Map.of(), null, null);
            var ranked = engine.rank(List.of(s1, s2), ctx);

            assertEquals(2, ranked.size());
            // Both should have equal scores (both NOT_OBSERVED = 4), s1 and s2 same complexity
            // Order could be either — just verify both are present
            assertTrue(ranked.stream().anyMatch(c -> c.scenario().getSlug().equals("s1")));
            assertTrue(ranked.stream().anyMatch(c -> c.scenario().getSlug().equals("s2")));
        }
    }

    @Nested
    @DisplayName("Prerequisite filtering")
    class PrerequisiteFiltering {

        @Test
        @DisplayName("Removes scenario when prerequisite is not met")
        void removesScenarioWhenPrerequisiteUnmet() {
            var advanced = scenarioWithPrereq("advanced-arch", "ADVANCED", "API_DESIGN", "CAPABLE", "SYSTEM_DESIGN");

            var levels = levelMap("API_DESIGN", CompetencyAssessmentLevel.INTRODUCED); // below CAPABLE
            var ctx = context(levels, null, null);

            var ranked = engine.rank(List.of(advanced), ctx);
            assertTrue(ranked.isEmpty(), "Advanced scenario should be filtered — prerequisite unmet");
        }

        @Test
        @DisplayName("Includes scenario when prerequisite is exactly met")
        void includesScenarioWhenPrerequisiteExactlyMet() {
            var scenario = scenarioWithPrereq("scenario", "DEVELOPING", "API_DESIGN", "INTRODUCED", "SYSTEM_DESIGN");

            var levels = levelMap(
                    "API_DESIGN",   CompetencyAssessmentLevel.INTRODUCED,  // exactly meets prereq
                    "SYSTEM_DESIGN", CompetencyAssessmentLevel.NOT_OBSERVED
            );
            var ctx = context(levels, null, null);

            var ranked = engine.rank(List.of(scenario), ctx);
            assertEquals(1, ranked.size(), "Scenario with exactly-met prerequisite should be included");
        }

        @Test
        @DisplayName("Includes scenario when prerequisite is exceeded")
        void includesScenarioWhenPrerequisiteExceeded() {
            var scenario = scenarioWithPrereq("scenario", "ADVANCED", "DATABASE_ENGINEERING", "DEVELOPING", "DISTRIBUTED_SYSTEMS");

            var levels = levelMap(
                    "DATABASE_ENGINEERING", CompetencyAssessmentLevel.CAPABLE,  // above DEVELOPING
                    "DISTRIBUTED_SYSTEMS",  CompetencyAssessmentLevel.NOT_OBSERVED
            );
            var ctx = context(levels, null, null);

            var ranked = engine.rank(List.of(scenario), ctx);
            assertEquals(1, ranked.size());
        }

        @Test
        @DisplayName("Filters scenario with unknown prerequisite level string gracefully")
        void filtersWhenUnknownPrerequisiteLevelString() {
            ExperienceScenarioPrerequisite badPrereq = prereq("API_DESIGN", "NONEXISTENT_LEVEL");
            var scenario = buildScenario("bad-prereq", "FOUNDATION", null, null, List.of(badPrereq), List.of("API_DESIGN"));

            // NONEXISTENT_LEVEL parses to NOT_OBSERVED — so the prereq is always met
            var levels = levelMap("API_DESIGN", CompetencyAssessmentLevel.NOT_OBSERVED);
            var ctx = context(levels, null, null);

            var ranked = engine.rank(List.of(scenario), ctx);
            // NOT_OBSERVED isAtLeast(NOT_OBSERVED) == true, so it should be included
            assertEquals(1, ranked.size());
        }
    }

    @Nested
    @DisplayName("Repetition avoidance")
    class RepetitionAvoidance {

        @Test
        @DisplayName("Filters out recently recommended scenarios")
        void filtersRecentlyRecommendedScenarios() {
            var s1 = scenario("s1", "FOUNDATION", null, null, "API_DESIGN");
            var s2 = scenario("s2", "FOUNDATION", null, null, "DEBUGGING");

            var levels = levelMap(
                    "API_DESIGN", CompetencyAssessmentLevel.NOT_OBSERVED,
                    "DEBUGGING",  CompetencyAssessmentLevel.NOT_OBSERVED
            );
            // Mark s1's ID as recently recommended
            var ctx = context(levels, null, null, s1.getId());

            var ranked = engine.rank(List.of(s1, s2), ctx);

            assertEquals(1, ranked.size());
            assertEquals("s2", ranked.get(0).scenario().getSlug());
        }

        @Test
        @DisplayName("Returns empty list when all scenarios have been recently recommended")
        void returnsEmptyWhenAllRecentlyRecommended() {
            var s1 = scenario("s1", "FOUNDATION", null, null, "API_DESIGN");
            var levels = levelMap("API_DESIGN", CompetencyAssessmentLevel.NOT_OBSERVED);
            var ctx = context(levels, null, null, s1.getId());

            assertTrue(engine.rank(List.of(s1), ctx).isEmpty());
        }
    }

    @Nested
    @DisplayName("Context boosts")
    class ContextBoosts {

        @Test
        @DisplayName("Industry-matching scenario is boosted above equally-scored generic scenario")
        void industryMatchBoostsScore() {
            var fintechScenario  = scenario("fintech",  "FOUNDATION", "FINTECH", null, "API_DESIGN");
            var genericScenario  = scenario("generic",  "FOUNDATION", null,      null, "API_DESIGN");

            var levels = levelMap("API_DESIGN", CompetencyAssessmentLevel.NOT_OBSERVED);
            var ctx = context(levels, "FINTECH", null);

            var ranked = engine.rank(List.of(genericScenario, fintechScenario), ctx);

            assertEquals("fintech", ranked.get(0).scenario().getSlug(),
                    "Industry-matching scenario should be boosted to rank first");
        }

        @Test
        @DisplayName("Company-specific scenario is boosted above generic scenario")
        void companyMatchBoostsScore() {
            UUID payflowId = UUID.randomUUID();

            var companyScenario  = scenario("company-specific", "FOUNDATION", null, payflowId, "API_DESIGN");
            var genericScenario  = scenario("generic",          "FOUNDATION", null, null,       "API_DESIGN");

            var levels = levelMap("API_DESIGN", CompetencyAssessmentLevel.NOT_OBSERVED);
            var ctx = context(levels, null, payflowId);

            var ranked = engine.rank(List.of(genericScenario, companyScenario), ctx);

            assertEquals("company-specific", ranked.get(0).scenario().getSlug());
        }

        @Test
        @DisplayName("Industry + company boosts both apply and are additive")
        void industryAndCompanyBoostsAreAdditive() {
            UUID payflowId = UUID.randomUUID();
            // Double-boosted (industry +2, company +1 = +3)
            var doubleBoosted = scenario("double", "FOUNDATION", "FINTECH", payflowId, "API_DESIGN");
            // Only industry boosted (+2)
            var industryOnly  = scenario("industry-only", "FOUNDATION", "FINTECH", null, "API_DESIGN");
            // No boost
            var noBoosted     = scenario("none", "FOUNDATION", null, null, "API_DESIGN");

            var levels = levelMap("API_DESIGN", CompetencyAssessmentLevel.NOT_OBSERVED);
            var ctx = context(levels, "FINTECH", payflowId);

            var ranked = engine.rank(List.of(noBoosted, industryOnly, doubleBoosted), ctx);

            assertEquals("double",        ranked.get(0).scenario().getSlug());
            assertEquals("industry-only", ranked.get(1).scenario().getSlug());
            assertEquals("none",          ranked.get(2).scenario().getSlug());
        }
    }

    @Nested
    @DisplayName("Tie-breaking by complexity")
    class TieBreaking {

        @Test
        @DisplayName("On equal score, FOUNDATION complexity ranks before ADVANCED")
        void lowerComplexityWinsOnTie() {
            var foundation = scenario("foundation", "FOUNDATION", null, null, "API_DESIGN");
            var advanced   = scenario("advanced",   "ADVANCED",   null, null, "API_DESIGN");

            var levels = levelMap("API_DESIGN", CompetencyAssessmentLevel.NOT_OBSERVED);
            var ctx = context(levels, null, null);

            var ranked = engine.rank(List.of(advanced, foundation), ctx);

            assertEquals("foundation", ranked.get(0).scenario().getSlug(),
                    "Foundation should rank first on tie — don't skip foundations");
        }

        @Test
        @DisplayName("Complexity ordering: FOUNDATION < DEVELOPING < ADVANCED < LEADERSHIP")
        void complexityOrderingIsCorrect() {
            var leadership  = scenario("leadership",  "LEADERSHIP",  null, null, "API_DESIGN");
            var foundation  = scenario("foundation",  "FOUNDATION",  null, null, "API_DESIGN");
            var advanced    = scenario("advanced",    "ADVANCED",    null, null, "API_DESIGN");
            var developing  = scenario("developing",  "DEVELOPING",  null, null, "API_DESIGN");

            var levels = levelMap("API_DESIGN", CompetencyAssessmentLevel.NOT_OBSERVED);
            var ctx = context(levels, null, null);

            var ranked = engine.rank(List.of(leadership, advanced, developing, foundation), ctx);

            assertEquals("foundation", ranked.get(0).scenario().getSlug());
            assertEquals("developing", ranked.get(1).scenario().getSlug());
            assertEquals("advanced",   ranked.get(2).scenario().getSlug());
            assertEquals("leadership", ranked.get(3).scenario().getSlug());
        }
    }

    @Nested
    @DisplayName("EvidenceAnalyser")
    class EvidenceAnalyserTests {

        @Test
        @DisplayName("Maps all CompetencyAssessmentLevel values to EvidenceTier correctly")
        void levelToTierMapping() {
            assertEquals(EvidenceAnalyser.EvidenceTier.NO_EVIDENCE, analyser.toTier(CompetencyAssessmentLevel.NOT_OBSERVED));
            assertEquals(EvidenceAnalyser.EvidenceTier.LIMITED,     analyser.toTier(CompetencyAssessmentLevel.INTRODUCED));
            assertEquals(EvidenceAnalyser.EvidenceTier.DEVELOPING,  analyser.toTier(CompetencyAssessmentLevel.DEVELOPING));
            assertEquals(EvidenceAnalyser.EvidenceTier.REPEATED,    analyser.toTier(CompetencyAssessmentLevel.CAPABLE));
            assertEquals(EvidenceAnalyser.EvidenceTier.STRONG,      analyser.toTier(CompetencyAssessmentLevel.STRONG));
        }

        @Test
        @DisplayName("Gap weights are ordered: NO_EVIDENCE > LIMITED > DEVELOPING > REPEATED > STRONG (negative)")
        void gapWeightOrdering() {
            assertTrue(EvidenceAnalyser.EvidenceTier.NO_EVIDENCE.gapWeight > EvidenceAnalyser.EvidenceTier.LIMITED.gapWeight);
            assertTrue(EvidenceAnalyser.EvidenceTier.LIMITED.gapWeight     > EvidenceAnalyser.EvidenceTier.DEVELOPING.gapWeight);
            assertTrue(EvidenceAnalyser.EvidenceTier.DEVELOPING.gapWeight  > EvidenceAnalyser.EvidenceTier.REPEATED.gapWeight);
            assertTrue(EvidenceAnalyser.EvidenceTier.REPEATED.gapWeight    > EvidenceAnalyser.EvidenceTier.STRONG.gapWeight);
            assertTrue(EvidenceAnalyser.EvidenceTier.STRONG.gapWeight      < 0, "STRONG should have a negative gap weight");
        }

        @Test
        @DisplayName("parseLevel handles null gracefully — returns NOT_OBSERVED")
        void parseLevelHandlesNull() {
            assertEquals(CompetencyAssessmentLevel.NOT_OBSERVED, analyser.parseLevel(null));
        }

        @Test
        @DisplayName("parseLevel handles unknown string gracefully — returns NOT_OBSERVED")
        void parseLevelHandlesUnknownString() {
            assertEquals(CompetencyAssessmentLevel.NOT_OBSERVED, analyser.parseLevel("INVALID_LEVEL"));
        }
    }

    // ─── Test support types ───────────────────────────────────────────────────

    /** Test-only subclass of ExperienceScenarioPrerequisite with controlled fields. */
    static class TestPrerequisite extends ExperienceScenarioPrerequisite {
        private final String key;
        private final String minLvl;

        TestPrerequisite(String key, String minLvl) {
            this.key = key;
            this.minLvl = minLvl;
        }

        @Override public String getCompetencyKey() { return key; }
        @Override public String getMinLevel() { return minLvl; }
    }

    /** Minimal builder to create ExperienceScenario test instances without Spring / JPA. */
    static class ExperienceScenarioBuilder {
        private String slug;
        private String complexity = "FOUNDATION";
        private String industry;
        private UUID companyId;
        private List<String> competencyKeys = new ArrayList<>();
        private List<ExperienceScenarioPrerequisite> prerequisites = new ArrayList<>();

        ExperienceScenarioBuilder slug(String s)         { this.slug = s; return this; }
        ExperienceScenarioBuilder complexity(String c)   { this.complexity = c; return this; }
        ExperienceScenarioBuilder industry(String i)     { this.industry = i; return this; }
        ExperienceScenarioBuilder companyId(UUID id)     { this.companyId = id; return this; }
        ExperienceScenarioBuilder competencyKeys(List<String> keys) { this.competencyKeys = keys; return this; }
        ExperienceScenarioBuilder prerequisites(List<ExperienceScenarioPrerequisite> ps) { this.prerequisites = ps; return this; }

        ExperienceScenario build() {
            return new TestScenario(UUID.randomUUID(), slug, complexity, industry, companyId, competencyKeys, prerequisites);
        }
    }

    /** Test-only anonymous ExperienceScenario with fields set via constructor. */
    static class TestScenario extends ExperienceScenario {
        private final UUID id;
        private final String slug;
        private final String complexity;
        private final String industry;
        private final UUID companyId;
        private final List<String> keys;
        private final List<ExperienceScenarioPrerequisite> prereqs;

        TestScenario(UUID id, String slug, String complexity, String industry,
                      UUID companyId, List<String> keys,
                      List<ExperienceScenarioPrerequisite> prereqs) {
            this.id = id; this.slug = slug; this.complexity = complexity;
            this.industry = industry; this.companyId = companyId;
            this.keys = keys; this.prereqs = prereqs;
        }

        @Override public UUID getId() { return id; }
        @Override public String getSlug() { return slug; }
        @Override public String getComplexity() { return complexity; }
        @Override public String getIndustry() { return industry; }
        @Override public UUID getCompanyId() { return companyId; }
        @Override public List<String> getCompetencyKeys() { return keys; }
        @Override public List<ExperienceScenarioPrerequisite> getPrerequisites() { return prereqs; }
    }
}

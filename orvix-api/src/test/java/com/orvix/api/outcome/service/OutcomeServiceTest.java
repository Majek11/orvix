package com.orvix.api.outcome.service;

import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import com.orvix.api.competency.service.CompetencyService;
import com.orvix.api.decision.entity.ArchitectureDecision;
import com.orvix.api.decision.entity.DecisionStatus;
import com.orvix.api.decision.repository.ArchitectureDecisionRepository;
import com.orvix.api.outcome.dto.OutcomeResponse;
import com.orvix.api.outcome.dto.SubmitFollowUpRequest;
import com.orvix.api.outcome.dto.SubmitReflectionRequest;
import com.orvix.api.outcome.entity.EngineeringOutcome;
import com.orvix.api.outcome.entity.OutcomeReflection;
import com.orvix.api.outcome.entity.OutcomeScenario;
import com.orvix.api.outcome.repository.EngineeringOutcomeRepository;
import com.orvix.api.outcome.repository.OutcomeReflectionRepository;
import com.orvix.api.outcome.repository.OutcomeScenarioRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OutcomeServiceTest {

    @Mock private EngineeringOutcomeRepository outcomeRepository;
    @Mock private OutcomeScenarioRepository scenarioRepository;
    @Mock private OutcomeReflectionRepository reflectionRepository;
    @Mock private ArchitectureDecisionRepository decisionRepository;
    @Mock private com.orvix.api.identity.repository.UserRepository userRepository;
    @Mock private com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository enrollmentRepository;
    @Mock private com.orvix.api.simulation.team.repository.TeamRepository teamRepository;

    private StubCompetencyService competencyService;
    private StubTimelineService timelineService;

    private OutcomeService outcomeService;

    private UUID userId;
    private UUID decisionId;
    private UUID scenarioId;
    private UUID outcomeScenarioId;
    private UUID companyId;
    private UUID teamId;

    // Test Stubs to bypass Mockito CGLIB subclassing limitations on Java 25
    static class StubCompetencyService extends CompetencyService {
        final List<RecordedEvidence> recorded = new ArrayList<>();
        record RecordedEvidence(UUID userId, String key, CompetencyAssessmentLevel level, String observation, String source) {}

        StubCompetencyService() { super(null, null, null, null, null, null, null); }

        @Override
        public com.orvix.api.competency.entity.CompetencyEvidence recordEvidence(UUID userId, String competencyKey, UUID sourceId, UUID teamId,
                                   CompetencyAssessmentLevel level, String observation, String sourceActivity) {
            recorded.add(new RecordedEvidence(userId, competencyKey, level, observation, sourceActivity));
            return null;
        }
    }

    static class StubTimelineService extends TimelineService {
        final List<RecordedTimeline> recorded = new ArrayList<>();
        record RecordedTimeline(UUID userId, String eventType, UUID referenceId) {}

        StubTimelineService() { super(null, null, null, null, null, null, null); }

        @Override
        public void recordEvent(UUID userId, String eventType, UUID referenceId) {
            recorded.add(new RecordedTimeline(userId, eventType, referenceId));
        }
    }

    @BeforeEach
    void setUp() {
        competencyService = new StubCompetencyService();
        timelineService = new StubTimelineService();

        outcomeService = new OutcomeService(
                outcomeRepository,
                scenarioRepository,
                reflectionRepository,
                decisionRepository,
                competencyService,
                timelineService,
                userRepository,
                enrollmentRepository,
                teamRepository
        );

        userId = UUID.randomUUID();
        decisionId = UUID.randomUUID();
        scenarioId = UUID.randomUUID();
        outcomeScenarioId = UUID.randomUUID();
        companyId = UUID.randomUUID();
        teamId = UUID.randomUUID();
    }

    @Test
    @DisplayName("generateOutcomeIfAvailable creates an outcome and records timeline event when ADR is accepted")
    void generateOutcomeIfAvailable_success() {
        ArchitectureDecision decision = new ArchitectureDecision();
        decision.setStatus(DecisionStatus.ACCEPTED);
        decision.setScenarioId(scenarioId);
        decision.setCompanyId(companyId);
        decision.setTeamId(teamId);

        OutcomeScenario scenario = new OutcomeScenario(
                scenarioId,
                "Settlement Latency vs Complexity",
                "Asynchronous settlement queue deployed to production.",
                "[{\"metric\":\"P95 Latency\",\"beforeValue\":\"480ms\",\"afterValue\":\"170ms\",\"expectedDirection\":\"LOWER\",\"outcomeType\":\"PERFORMANCE\",\"observedState\":\"SUCCESS\"}]",
                "MIXED",
                "[{\"title\":\"Eventual Consistency Lag\",\"description\":\"Settlement updates take up to 2s to reflect.\",\"state\":\"NEGATIVE\"}]"
        );

        when(decisionRepository.findById(decisionId)).thenReturn(Optional.of(decision));
        when(outcomeRepository.findByUserIdAndDecisionId(userId, decisionId)).thenReturn(Optional.empty());
        when(scenarioRepository.findByDecisionScenarioId(scenarioId)).thenReturn(Optional.of(scenario));
        when(outcomeRepository.save(any(EngineeringOutcome.class))).thenAnswer(i -> i.getArgument(0));

        outcomeService.generateOutcomeIfAvailable(userId, decisionId);

        ArgumentCaptor<EngineeringOutcome> captor = ArgumentCaptor.forClass(EngineeringOutcome.class);
        verify(outcomeRepository).save(captor.capture());
        EngineeringOutcome saved = captor.getValue();

        assertThat(saved.getUserId()).isEqualTo(userId);
        assertThat(saved.getDecisionId()).isEqualTo(decisionId);
        assertThat(saved.getOverallState()).isEqualTo("MIXED");
        assertThat(saved.getStatus()).isEqualTo("AVAILABLE");

        assertThat(timelineService.recorded).hasSize(1);
        assertThat(timelineService.recorded.get(0).eventType()).isEqualTo("OUTCOME_GENERATED");
    }

    @Test
    @DisplayName("generateOutcomeIfAvailable skips creation if outcome already exists")
    void generateOutcomeIfAvailable_duplicateSkipped() {
        ArchitectureDecision decision = new ArchitectureDecision();
        decision.setStatus(DecisionStatus.ACCEPTED);
        decision.setScenarioId(scenarioId);

        when(decisionRepository.findById(decisionId)).thenReturn(Optional.of(decision));
        when(outcomeRepository.findByUserIdAndDecisionId(userId, decisionId))
                .thenReturn(Optional.of(new EngineeringOutcome(userId, decisionId, outcomeScenarioId, companyId, teamId)));

        outcomeService.generateOutcomeIfAvailable(userId, decisionId);

        verify(outcomeRepository, never()).save(any());
        assertThat(timelineService.recorded).isEmpty();
    }

    @Test
    @DisplayName("submitReflection updates outcome status, saves reflection, and records competency evidence & timeline event")
    void submitReflection_success() {
        UUID outcomeId = UUID.randomUUID();
        EngineeringOutcome outcome = new EngineeringOutcome(userId, decisionId, outcomeScenarioId, companyId, teamId);

        OutcomeScenario scenario = new OutcomeScenario(
                scenarioId,
                "Settlement Latency",
                "Deployed async queue",
                "[]",
                "POSITIVE",
                "[]"
        );

        SubmitReflectionRequest req = new SubmitReflectionRequest(
                "P95 Latency dropped to 170ms as predicted",
                "Eventual consistency caused minor user support questions",
                "Assumed database read replicas were instantly synced",
                "Operational complexity of dead-letter queues",
                "YES",
                "Would add idempotency keys from day one"
        );

        java.util.concurrent.atomic.AtomicReference<OutcomeReflection> savedRef = new java.util.concurrent.atomic.AtomicReference<>();
        when(outcomeRepository.findById(outcomeId)).thenReturn(Optional.of(outcome));
        when(scenarioRepository.findById(outcomeScenarioId)).thenReturn(Optional.of(scenario));
        when(reflectionRepository.findByOutcomeId(outcomeId)).thenAnswer(i -> Optional.ofNullable(savedRef.get()));
        when(decisionRepository.findById(decisionId)).thenReturn(Optional.empty());
        when(outcomeRepository.save(any())).thenAnswer(i -> i.getArgument(0));
        when(reflectionRepository.save(any())).thenAnswer(i -> {
            savedRef.set(i.getArgument(0));
            return i.getArgument(0);
        });

        OutcomeResponse response = outcomeService.submitReflection(userId, outcomeId, req);

        assertThat(response.status()).isEqualTo("COMPLETE");
        assertThat(response.reflection()).isNotNull();
        assertThat(response.reflection().whatWentAsExpected()).isEqualTo("P95 Latency dropped to 170ms as predicted");
        assertThat(response.reflection().wouldDecideSame()).isEqualTo("YES");

        assertThat(timelineService.recorded).hasSize(1);
        assertThat(timelineService.recorded.get(0).eventType()).isEqualTo("OUTCOME_REFLECTION_SUBMITTED");

        assertThat(competencyService.recorded).extracting(StubCompetencyService.RecordedEvidence::key)
                .contains("TECHNICAL_JUDGMENT", "ARCHITECTURE", "SYSTEMS_THINKING", "RELIABILITY");
    }

    @Test
    @DisplayName("submitReflection throws AccessDeniedException when accessing another user's outcome")
    void submitReflection_accessDenied() {
        UUID outcomeId = UUID.randomUUID();
        UUID otherUser = UUID.randomUUID();
        EngineeringOutcome outcome = new EngineeringOutcome(otherUser, decisionId, outcomeScenarioId, companyId, teamId);

        SubmitReflectionRequest req = new SubmitReflectionRequest("a", "b", "c", "d", "YES", "e");
        when(outcomeRepository.findById(outcomeId)).thenReturn(Optional.of(outcome));

        assertThatThrownBy(() -> outcomeService.submitReflection(userId, outcomeId, req))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    @DisplayName("submitFollowUp logs follow-up note and triggers timeline event & competency evidence")
    void submitFollowUp_success() {
        UUID outcomeId = UUID.randomUUID();
        EngineeringOutcome outcome = new EngineeringOutcome(userId, decisionId, outcomeScenarioId, companyId, teamId);

        OutcomeScenario scenario = new OutcomeScenario(
                scenarioId,
                "Settlement Latency",
                "Deployed async queue",
                "[]",
                "MIXED",
                "[]"
        );

        SubmitFollowUpRequest req = new SubmitFollowUpRequest(
                "Eventual consistency lag caused data drift",
                "Revert to synchronous pipeline with Redis caching layer",
                null
        );

        when(outcomeRepository.findById(outcomeId)).thenReturn(Optional.of(outcome));
        when(scenarioRepository.findById(outcomeScenarioId)).thenReturn(Optional.of(scenario));
        when(decisionRepository.findById(decisionId)).thenReturn(Optional.empty());
        when(outcomeRepository.save(any())).thenAnswer(i -> i.getArgument(0));

        OutcomeResponse response = outcomeService.submitFollowUp(userId, outcomeId, req);

        assertThat(outcome.getFollowUpNote()).contains("Eventual consistency lag caused data drift");
        assertThat(outcome.getFollowUpNote()).contains("Revert to synchronous pipeline with Redis caching layer");

        assertThat(timelineService.recorded).hasSize(1);
        assertThat(timelineService.recorded.get(0).eventType()).isEqualTo("OUTCOME_FOLLOWUP_PROPOSED");

        assertThat(competencyService.recorded).extracting(StubCompetencyService.RecordedEvidence::key)
                .contains("RISK_MANAGEMENT", "DECISION_MAKING");
    }

    @Test
    @DisplayName("getTeamOutcomes returns outcomes for team members")
    void getTeamOutcomes_success() {
        EngineeringOutcome outcome = new EngineeringOutcome(userId, decisionId, outcomeScenarioId, companyId, teamId);
        OutcomeScenario scenario = new OutcomeScenario(scenarioId, "Title", "Desc", "[]", "POSITIVE", "[]");

        // Viewer is a staff reviewer, which authorizes viewing team outcomes.
        when(userRepository.findById(userId)).thenReturn(Optional.of(new com.orvix.api.identity.entity.User(
                userId, "reviewer@t.io", "h", com.orvix.api.identity.entity.Role.REVIEWER, java.time.LocalDateTime.now())));
        when(outcomeRepository.findByTeamIdOrderByCreatedAtDesc(teamId)).thenReturn(List.of(outcome));
        when(scenarioRepository.findById(outcomeScenarioId)).thenReturn(Optional.of(scenario));
        when(decisionRepository.findById(decisionId)).thenReturn(Optional.empty());

        List<OutcomeResponse> results = outcomeService.getTeamOutcomes(userId, teamId);

        assertThat(results).hasSize(1);
        assertThat(results.get(0).teamId()).isEqualTo(teamId);
    }
}

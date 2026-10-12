package com.orvix.api.outcome.service;

import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import com.orvix.api.competency.service.CompetencyService;
import com.orvix.api.decision.entity.ArchitectureDecision;
import com.orvix.api.decision.entity.DecisionStatus;
import com.orvix.api.decision.repository.ArchitectureDecisionRepository;
import com.orvix.api.outcome.dto.OutcomeResponse;
import com.orvix.api.outcome.dto.SubmitReflectionRequest;
import com.orvix.api.outcome.entity.EngineeringOutcome;
import com.orvix.api.outcome.entity.OutcomeReflection;
import com.orvix.api.outcome.entity.OutcomeScenario;
import com.orvix.api.outcome.repository.EngineeringOutcomeRepository;
import com.orvix.api.outcome.repository.OutcomeReflectionRepository;
import com.orvix.api.outcome.repository.OutcomeScenarioRepository;
import com.orvix.api.outcome.dto.SubmitFollowUpRequest;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class OutcomeService {

    private final EngineeringOutcomeRepository outcomeRepository;
    private final OutcomeScenarioRepository scenarioRepository;
    private final OutcomeReflectionRepository reflectionRepository;
    private final ArchitectureDecisionRepository decisionRepository;
    private final CompetencyService competencyService;
    private final TimelineService timelineService;
    private final UserRepository userRepository;
    private final CompanyEnrollmentRepository enrollmentRepository;
    private final TeamRepository teamRepository;

    public OutcomeService(EngineeringOutcomeRepository outcomeRepository,
                          OutcomeScenarioRepository scenarioRepository,
                          OutcomeReflectionRepository reflectionRepository,
                          ArchitectureDecisionRepository decisionRepository,
                          CompetencyService competencyService,
                          TimelineService timelineService,
                          UserRepository userRepository,
                          CompanyEnrollmentRepository enrollmentRepository,
                          TeamRepository teamRepository) {
        this.outcomeRepository = outcomeRepository;
        this.scenarioRepository = scenarioRepository;
        this.reflectionRepository = reflectionRepository;
        this.decisionRepository = decisionRepository;
        this.competencyService = competencyService;
        this.timelineService = timelineService;
        this.userRepository = userRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.teamRepository = teamRepository;
    }

    // ── authorization helpers ─────────────────────────────────────────────────

    private boolean isStaff(UUID userId) {
        User u = userRepository.findById(userId).orElse(null);
        return u != null && (u.getRole() == Role.REVIEWER
                || u.getRole() == Role.FACILITATOR
                || u.getRole() == Role.ADMIN);
    }

    private boolean isEnrolledInCompany(UUID userId, UUID companyId) {
        if (companyId == null) return false;
        return enrollmentRepository.findByUserId(userId)
                .map(e -> companyId.equals(e.getCompanyId()))
                .orElse(false);
    }

    private void requireCompanyAccess(UUID userId, UUID companyId) {
        if (isStaff(userId) || isEnrolledInCompany(userId, companyId)) return;
        throw new AccessDeniedException("You are not authorized to view outcomes for this company.");
    }

    /**
     * Called when an ADR is accepted — creates an outcome if a scenario exists.
     */
    @Transactional
    public void generateOutcomeIfAvailable(UUID userId, UUID decisionId) {
        ArchitectureDecision decision = decisionRepository.findById(decisionId).orElse(null);
        if (decision == null || decision.getStatus() != DecisionStatus.ACCEPTED) return;

        // Avoid duplicates
        if (outcomeRepository.findByUserIdAndDecisionId(userId, decisionId).isPresent()) return;

        OutcomeScenario scenario = scenarioRepository
                .findByDecisionScenarioId(decision.getScenarioId())
        		.orElse(null);
        if (scenario == null) return;

        EngineeringOutcome outcome = new EngineeringOutcome(
                userId, decisionId, scenario.getId(),
                decision.getCompanyId(), decision.getTeamId()
        );
        // Populate observed metrics from scenario (deterministic)
        outcome.setObservedMetrics(scenario.getExpectedOutcomes());
        outcome.setOverallState(scenario.getOverallState());
        EngineeringOutcome saved = outcomeRepository.save(outcome);

        try {
            timelineService.recordEvent(userId, "OUTCOME_GENERATED", saved.getId());
        } catch (Exception ignored) {}
    }

    public List<OutcomeResponse> getMyOutcomes(UUID userId) {
        return outcomeRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream().map(o -> buildResponse(o, userId)).toList();
    }

    public List<OutcomeResponse> getTeamOutcomes(UUID userId, UUID teamId) {
        if (!isStaff(userId)) {
            Team team = teamRepository.findById(teamId).orElse(null);
            if (team == null || !isEnrolledInCompany(userId, team.getCompanyId())) {
                throw new AccessDeniedException("You are not authorized to view outcomes for this team.");
            }
        }
        return outcomeRepository.findByTeamIdOrderByCreatedAtDesc(teamId)
                .stream().map(o -> buildResponse(o, userId)).toList();
    }

    public List<OutcomeResponse> getCompanyOutcomes(UUID userId, UUID companyId) {
        requireCompanyAccess(userId, companyId);
        return outcomeRepository.findByCompanyIdOrderByCreatedAtDesc(companyId)
                .stream().map(o -> buildResponse(o, userId)).toList();
    }

    public OutcomeResponse getOutcome(UUID userId, UUID outcomeId) {
        EngineeringOutcome outcome = outcomeRepository.findById(outcomeId)
                .orElseThrow(() -> new IllegalArgumentException("Outcome not found: " + outcomeId));

        // Authorization: owner, staff reviewer, or an engineer enrolled in the outcome's company.
        if (!outcome.getUserId().equals(userId)
                && !isStaff(userId)
                && !isEnrolledInCompany(userId, outcome.getCompanyId())) {
            throw new AccessDeniedException("Access denied to outcome: " + outcomeId);
        }
        return buildResponse(outcome, userId);
    }

    @Transactional
    public OutcomeResponse submitReflection(UUID userId, UUID outcomeId, SubmitReflectionRequest req) {
        EngineeringOutcome outcome = outcomeRepository.findById(outcomeId)
                .orElseThrow(() -> new IllegalArgumentException("Outcome not found: " + outcomeId));
        if (!outcome.getUserId().equals(userId))
            throw new AccessDeniedException("Access denied");

        OutcomeReflection reflection = reflectionRepository.findByOutcomeId(outcomeId).orElseGet(() ->
                new OutcomeReflection(outcomeId, userId,
                        req.whatWentAsExpected(), req.whatSurprisedYou(),
                        req.wrongAssumption(), req.underestimatedTradeOff(),
                        req.wouldDecideSame(), req.whatWouldChange()));

        OutcomeReflection savedReflection = reflectionRepository.save(reflection);

        outcome.setStatus("COMPLETE");
        outcome.setCompletedAt(OffsetDateTime.now());
        outcomeRepository.save(outcome);

        // Timeline Event
        try {
            timelineService.recordEvent(userId, "OUTCOME_REFLECTION_SUBMITTED", outcome.getId());
        } catch (Exception ignored) {}

        // Competency evidence integration
        try {
            competencyService.recordEvidence(userId, "TECHNICAL_JUDGMENT", null, null,
                    CompetencyAssessmentLevel.CAPABLE,
                    "Completed structured outcome reflection on decision: " + getDecisionTitle(outcome.getDecisionId()),
                    "OUTCOME_REFLECTION");
            competencyService.recordEvidence(userId, "ARCHITECTURE", null, null,
                    CompetencyAssessmentLevel.CAPABLE,
                    "Analysed actual system consequences of an architecture decision and identified " +
                    ("NO".equals(req.wouldDecideSame()) ? "a decision to reverse/supersede" : "validated trade-offs"),
                    "OUTCOME_ANALYSIS");
            competencyService.recordEvidence(userId, "SYSTEMS_THINKING", null, null,
                    CompetencyAssessmentLevel.DEVELOPING,
                    "Identified unexpected secondary trade-offs: " + req.underestimatedTradeOff(),
                    "SECONDARY_EFFECT_RECOGNITION");
            competencyService.recordEvidence(userId, "RELIABILITY", null, null,
                    CompetencyAssessmentLevel.DEVELOPING,
                    "Recognised wrong assumptions in system behavior: " + req.wrongAssumption(),
                    "ASSUMPTION_VALIDATION");
        } catch (Exception ignored) {}

        return buildResponseWithReflection(outcome, savedReflection);
    }

    @Transactional
    public OutcomeResponse submitFollowUp(UUID userId, UUID outcomeId, SubmitFollowUpRequest req) {
        EngineeringOutcome outcome = outcomeRepository.findById(outcomeId)
                .orElseThrow(() -> new IllegalArgumentException("Outcome not found: " + outcomeId));
        if (!outcome.getUserId().equals(userId))
            throw new AccessDeniedException("Access denied");

        String note = req.rationale() + " | Proposed Revision: " + req.proposedChange();
        outcome.setFollowUpNote(note);
        if (req.supersedeDecisionId() != null) {
            outcome.setFollowUpDecisionId(req.supersedeDecisionId());
        }
        outcomeRepository.save(outcome);

        // Timeline Event
        try {
            timelineService.recordEvent(userId, "OUTCOME_FOLLOWUP_PROPOSED", outcome.getId());
        } catch (Exception ignored) {}

        // Competency evidence
        try {
            competencyService.recordEvidence(userId, "RISK_MANAGEMENT", null, null,
                    CompetencyAssessmentLevel.CAPABLE,
                    "Proposed architectural follow-up change after observing system consequences: " + req.proposedChange(),
                    "OUTCOME_FOLLOWUP");
            competencyService.recordEvidence(userId, "DECISION_MAKING", null, null,
                    CompetencyAssessmentLevel.CAPABLE,
                    "Adapted engineering decision based on observed empirical metrics",
                    "ADAPTIVE_DECISION_MAKING");
        } catch (Exception ignored) {}

        return buildResponse(outcome, userId);
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private OutcomeResponse buildResponse(EngineeringOutcome o, UUID userId) {
        OutcomeScenario scenario = scenarioRepository.findById(o.getOutcomeScenarioId())
                .orElseThrow(() -> new IllegalArgumentException("Outcome scenario missing"));
        // A reflection is the author's private self-assessment. Never expose it to other viewers,
        // even staff or company peers who are allowed to see the outcome itself.
        OutcomeReflection reflection = o.getUserId().equals(userId)
                ? reflectionRepository.findByOutcomeId(o.getId()).orElse(null)
                : null;
        String decisionTitle = getDecisionTitle(o.getDecisionId());
        return OutcomeResponse.from(o, scenario, decisionTitle, reflection, getDecisionScenarioId(o.getDecisionId()));
    }

    private OutcomeResponse buildResponseWithReflection(EngineeringOutcome o, OutcomeReflection reflection) {
        OutcomeScenario scenario = scenarioRepository.findById(o.getOutcomeScenarioId())
                .orElseThrow(() -> new IllegalArgumentException("Outcome scenario missing"));
        String decisionTitle = getDecisionTitle(o.getDecisionId());
        return OutcomeResponse.from(o, scenario, decisionTitle, reflection, getDecisionScenarioId(o.getDecisionId()));
    }

    private UUID getDecisionScenarioId(UUID decisionId) {
        return decisionRepository.findById(decisionId).map(d -> d.getScenarioId()).orElse(null);
    }

    private String getDecisionTitle(UUID decisionId) {
        return decisionRepository.findById(decisionId)
                .map(ArchitectureDecision::getTitle)
                .orElse("Architecture Decision");
    }
}

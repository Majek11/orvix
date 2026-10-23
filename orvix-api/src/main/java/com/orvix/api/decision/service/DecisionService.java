package com.orvix.api.decision.service;

import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import com.orvix.api.competency.service.CompetencyService;
import com.orvix.api.decision.dto.*;
import com.orvix.api.decision.entity.*;
import com.orvix.api.decision.repository.*;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.outcome.service.OutcomeService;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import org.springframework.context.annotation.Lazy;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class DecisionService {

    private final DecisionScenarioRepository scenarioRepository;
    private final ArchitectureDecisionRepository decisionRepository;
    private final DecisionAlternativeRepository alternativeRepository;
    private final DecisionReviewRepository reviewRepository;
    private final CompetencyService competencyService;
    private final OutcomeService outcomeService;
    private final UserRepository userRepository;
    private final CompanyEnrollmentRepository enrollmentRepository;
    private final TeamRepository teamRepository;

    private final org.springframework.context.ApplicationEventPublisher events;

    public DecisionService(DecisionScenarioRepository scenarioRepository,
                            ArchitectureDecisionRepository decisionRepository,
                            DecisionAlternativeRepository alternativeRepository,
                            DecisionReviewRepository reviewRepository,
                            CompetencyService competencyService,
                            @Lazy OutcomeService outcomeService,
                            UserRepository userRepository,
                            CompanyEnrollmentRepository enrollmentRepository,
                            TeamRepository teamRepository,
                            org.springframework.context.ApplicationEventPublisher events) {
        this.events = events;
        this.scenarioRepository = scenarioRepository;
        this.decisionRepository = decisionRepository;
        this.alternativeRepository = alternativeRepository;
        this.reviewRepository = reviewRepository;
        this.competencyService = competencyService;
        this.outcomeService = outcomeService;
        this.userRepository = userRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.teamRepository = teamRepository;
    }

    private void notifyAuthor(ArchitectureDecision decision, String subject, String headline, String snippet) {
        if (events == null) return;
        events.publishEvent(new com.orvix.api.notification.ReviewNotificationEvent(
                decision.getUserId(), subject, headline, snippet, "/decisions/" + decision.getScenarioId()));
    }

    // ----------------------------------------------------------------
    // AUTHORIZATION HELPERS
    // ----------------------------------------------------------------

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

    /** A decision is visible to its owner, staff reviewers, or engineers enrolled in the same company. */
    private void authorizeDecisionView(UUID userId, ArchitectureDecision decision) {
        if (userId.equals(decision.getUserId())) return;
        if (isStaff(userId)) return;
        if (isEnrolledInCompany(userId, decision.getCompanyId())) return;
        throw new AccessDeniedException("You are not authorized to view this decision.");
    }

    // ----------------------------------------------------------------
    // SCENARIOS
    // ----------------------------------------------------------------

    public List<DecisionScenarioResponse> getScenarios(UUID userId, UUID companyId) {
        List<DecisionScenario> scenarios = companyId != null
                ? scenarioRepository.findByCompanyIdOrGlobal(companyId)
                : scenarioRepository.findVisibleOrderByCreatedAtDesc();

        // Published scenarios, plus archived ones this engineer already answered.
        return scenarios.stream()
                .map(s -> {
                    boolean hasDecision = decisionRepository.findByUserIdAndScenarioId(userId, s.getId()).isPresent();
                    return hasDecision || "PUBLISHED".equals(s.getPublication()) ? DecisionScenarioResponse.fromEntity(s, hasDecision) : null;
                })
                .filter(java.util.Objects::nonNull)
                .toList();
    }

    public DecisionScenarioResponse getScenario(UUID userId, UUID scenarioId) {
        DecisionScenario scenario = scenarioRepository.findById(scenarioId)
                .filter(s -> !"DRAFT".equals(s.getPublication())) // drafts exist only in the admin editor
                .orElseThrow(() -> new IllegalArgumentException("Scenario not found: " + scenarioId));
        boolean hasDecision = decisionRepository.findByUserIdAndScenarioId(userId, scenarioId).isPresent();
        return DecisionScenarioResponse.fromEntity(scenario, hasDecision);
    }

    // ----------------------------------------------------------------
    // PROPOSE DECISION (ADR Creation)
    // ----------------------------------------------------------------

    @Transactional
    public ArchitectureDecisionResponse proposeDecision(UUID userId, UUID scenarioId, ProposeDecisionRequest req) {
        DecisionScenario scenario = scenarioRepository.findById(scenarioId)
                .filter(s -> !"DRAFT".equals(s.getPublication()))
                .orElseThrow(() -> new IllegalArgumentException("Scenario not found: " + scenarioId));

        // Check if engineer already submitted for this scenario — allow update
        ArchitectureDecision decision = decisionRepository.findByUserIdAndScenarioId(userId, scenarioId)
                .orElseGet(() -> {
                    // Archived scenarios stay open to engineers who already proposed, but take no newcomers.
                    if (!"PUBLISHED".equals(scenario.getPublication())) {
                        throw new org.springframework.web.server.ResponseStatusException(
                                org.springframework.http.HttpStatus.CONFLICT, "This decision scenario is no longer open.");
                    }
                    var d = new ArchitectureDecision(userId, scenarioId, scenario.getCompanyId(), req.teamId(),
                            req.title(), req.context(), req.problem(), req.decision(), req.rationale(),
                            req.tradeOffs(), req.risks(), req.consequences());

                    // Assign ADR number if part of a team
                    if (req.teamId() != null) {
                        int nextNumber = decisionRepository.findMaxAdrNumberForTeam(req.teamId()) + 1;
                        d.setAdrNumber(nextNumber);
                    }
                    return d;
                });

        // A finalised ADR must not be silently rewritten (which previously also reset it to
        // PROPOSED and re-opened the propose→accept competency loop).
        if (decision.getStatus() == DecisionStatus.ACCEPTED
                || decision.getStatus() == DecisionStatus.REJECTED
                || decision.getStatus() == DecisionStatus.SUPERSEDED) {
            throw new IllegalStateException("This decision has been finalised and can no longer be edited.");
        }

        // Update all fields
        decision.setTitle(req.title());
        decision.setContext(req.context());
        decision.setProblem(req.problem());
        decision.setDecision(req.decision());
        decision.setRationale(req.rationale());
        decision.setTradeOffs(req.tradeOffs());
        decision.setRisks(req.risks());
        decision.setConsequences(req.consequences());
        decision.setStatus(DecisionStatus.PROPOSED);
        decision.setUpdatedAt(OffsetDateTime.now());

        ArchitectureDecision saved = decisionRepository.save(decision);

        // Sync alternatives
        if (req.alternatives() != null) {
            alternativeRepository.deleteByDecisionId(saved.getId());
            List<DecisionAlternative> alts = new java.util.ArrayList<>();
            int order = 0;
            for (var a : req.alternatives()) {
                alts.add(new DecisionAlternative(saved.getId(), a.name(), a.description(),
                        a.pros(), a.cons(), a.reasonRejected(), order++));
            }
            alternativeRepository.saveAll(alts);
        }

        // Record competency evidence
        try {
            competencyService.recordEvidence(userId, "ARCHITECTURE", null, null,
                    CompetencyAssessmentLevel.DEVELOPING,
                    "Proposed Architecture Decision Record: " + req.title(),
                    "ADR_PROPOSED");
        } catch (Exception ignored) {}

        return buildResponse(saved);
    }

    // ----------------------------------------------------------------
    // GET DECISION
    // ----------------------------------------------------------------

    public ArchitectureDecisionResponse getDecision(UUID userId, UUID decisionId) {
        ArchitectureDecision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new IllegalArgumentException("Decision not found: " + decisionId));
        authorizeDecisionView(userId, decision);
        return buildResponse(decision);
    }

    public ArchitectureDecisionResponse getDecisionForScenario(UUID userId, UUID scenarioId) {
        ArchitectureDecision decision = decisionRepository.findByUserIdAndScenarioId(userId, scenarioId)
                .orElseThrow(() -> new IllegalArgumentException("No decision found for this scenario."));
        return buildResponse(decision);
    }

    public List<ArchitectureDecisionResponse> getMyDecisions(UUID userId) {
        return decisionRepository.findByUserIdOrderBySubmittedAtDesc(userId)
                .stream().map(this::buildResponse).toList();
    }

    public List<ArchitectureDecisionResponse> getTeamDecisions(UUID userId, UUID teamId) {
        // Team ADRs are visible only to staff or engineers enrolled in the team's company.
        if (!isStaff(userId)) {
            Team team = teamRepository.findById(teamId).orElse(null);
            if (team == null || !isEnrolledInCompany(userId, team.getCompanyId())) {
                throw new AccessDeniedException("You are not authorized to view this team's decisions.");
            }
        }
        return decisionRepository.findByTeamIdOrderBySubmittedAtDesc(teamId)
                .stream().map(this::buildResponse).toList();
    }

    // ----------------------------------------------------------------
    // SUBMIT FOR REVIEW
    // ----------------------------------------------------------------

    @Transactional
    public ArchitectureDecisionResponse submitForReview(UUID userId, UUID decisionId) {
        ArchitectureDecision decision = getAndValidateOwnership(userId, decisionId);

        if (decision.getStatus() != DecisionStatus.PROPOSED) {
            throw new IllegalStateException("Only PROPOSED decisions can be submitted for review.");
        }

        decision.setStatus(DecisionStatus.UNDER_REVIEW);
        decision.setUpdatedAt(OffsetDateTime.now());
        return buildResponse(decisionRepository.save(decision));
    }

    // ----------------------------------------------------------------
    // REVIEW (peer action)
    // ----------------------------------------------------------------

    @Transactional
    public ArchitectureDecisionResponse reviewDecision(UUID reviewerId, UUID decisionId, ReviewDecisionRequest req) {
        ArchitectureDecision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new IllegalArgumentException("Decision not found: " + decisionId));

        if (reviewerId.equals(decision.getUserId())) {
            throw new AccessDeniedException("Engineers cannot review their own decisions.");
        }
        // Reviewing returns the full decision, so the reviewer must be allowed to read it (N8).
        authorizeDecisionView(reviewerId, decision);

        // A review can only be given once the author has submitted the ADR for review. This stops
        // a decision being "reviewed" straight out of draft.
        if (decision.getStatus() != DecisionStatus.UNDER_REVIEW) {
            throw new IllegalStateException("This decision is not currently under review.");
        }

        ReviewOutcome outcome = ReviewOutcome.valueOf(req.outcome());
        DecisionReview review = new DecisionReview(decisionId, reviewerId, outcome, req.comment());
        reviewRepository.save(review);

        // Only a staff reviewer's approval writes competency evidence to the author's record.
        // Peer reviews are still recorded, but cannot be used to farm progression via a second account.
        if (outcome == ReviewOutcome.APPROVED && isStaff(reviewerId)) {
            try {
                competencyService.recordEvidence(decision.getUserId(), "ARCHITECTURE", null, null,
                        CompetencyAssessmentLevel.CAPABLE,
                        "Architecture Decision Record approved by peer reviewer: " + decision.getTitle(),
                        "ADR_APPROVED");
            } catch (Exception ignored) {}
        }

        String subject = switch (outcome) {
            case APPROVED -> "A reviewer approved your decision record";
            case REJECTED -> "A reviewer rejected your decision record";
            case CONCERN -> "A reviewer raised a concern on your decision record";
            case QUESTION, CLARIFICATION_REQUESTED -> "A reviewer has a question about your decision record";
        };
        notifyAuthor(decision, subject, "Your decision record \"" + decision.getTitle() + "\" has a new review.", req.comment());

        return buildResponse(decision);
    }

    // ----------------------------------------------------------------
    // ACCEPT / REJECT
    // ----------------------------------------------------------------

    @Transactional
    public ArchitectureDecisionResponse acceptDecision(UUID userId, UUID decisionId) {
        ArchitectureDecision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new IllegalArgumentException("Decision not found: " + decisionId));

        authorizeAcceptReject(userId, decision);

        decision.setStatus(DecisionStatus.ACCEPTED);
        decision.setResolvedAt(OffsetDateTime.now());
        decision.setUpdatedAt(OffsetDateTime.now());
        ArchitectureDecision saved = decisionRepository.save(decision);

        try {
            competencyService.recordEvidence(decision.getUserId(), "TECHNICAL_JUDGMENT", null, null,
                    CompetencyAssessmentLevel.CAPABLE,
                    "Architecture Decision Record accepted: " + decision.getTitle(),
                    "ADR_ACCEPTED");
        } catch (Exception ignored) {}

        // Generate outcome if a scenario exists for this decision
        try { outcomeService.generateOutcomeIfAvailable(decision.getUserId(), saved.getId()); }
        catch (Exception ignored) {}

        notifyAuthor(decision, "Your decision record was accepted",
                "Your decision record \"" + decision.getTitle() + "\" was accepted.", null);

        return buildResponse(saved);
    }

    @Transactional
    public ArchitectureDecisionResponse rejectDecision(UUID userId, UUID decisionId, String reason) {
        ArchitectureDecision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new IllegalArgumentException("Decision not found: " + decisionId));

        authorizeAcceptReject(userId, decision);

        decision.setStatus(DecisionStatus.REJECTED);
        decision.setResolvedAt(OffsetDateTime.now());
        decision.setUpdatedAt(OffsetDateTime.now());

        if (reason != null && !reason.isBlank()) {
            reviewRepository.save(new DecisionReview(decisionId, userId, ReviewOutcome.REJECTED, reason));
        }
        notifyAuthor(decision, "Your decision record was not accepted",
                "Your decision record \"" + decision.getTitle() + "\" was not accepted.", reason);

        return buildResponse(decisionRepository.save(decision));
    }

    @Transactional
    public ArchitectureDecisionResponse supersedeDecision(UUID userId, UUID decisionId, SupersedeDecisionRequest req) {
        ArchitectureDecision decision = getAndValidateOwnership(userId, decisionId);

        if (decision.getStatus() == DecisionStatus.PROPOSED) {
            throw new IllegalStateException("Only ACCEPTED decisions can be superseded.");
        }

        decision.setStatus(DecisionStatus.SUPERSEDED);
        if (req.newDecisionId() != null) {
            decision.setSupersedesBy(req.newDecisionId());
        }
        decision.setUpdatedAt(OffsetDateTime.now());
        decision.setResolvedAt(OffsetDateTime.now());

        reviewRepository.save(new DecisionReview(decisionId, userId, ReviewOutcome.CONCERN,
                "Decision superseded: " + req.reason()));

        return buildResponse(decisionRepository.save(decision));
    }

    // ----------------------------------------------------------------
    // HELPERS
    // ----------------------------------------------------------------

    /**
     * Accepting or rejecting an ADR is a reviewer decision that writes competency evidence to the
     * author's record. It requires a staff role, forbids acting on your own ADR, and only applies to
     * a decision that has actually been submitted for review.
     */
    private void authorizeAcceptReject(UUID userId, ArchitectureDecision decision) {
        if (!isStaff(userId)) {
            throw new AccessDeniedException("Only reviewers, facilitators or admins can accept or reject decisions.");
        }
        if (userId.equals(decision.getUserId())) {
            throw new AccessDeniedException("You cannot accept or reject your own decision.");
        }
        if (decision.getStatus() != DecisionStatus.UNDER_REVIEW) {
            throw new IllegalStateException("Only decisions under review can be accepted or rejected.");
        }
    }

    private ArchitectureDecision getAndValidateOwnership(UUID userId, UUID decisionId) {
        ArchitectureDecision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new IllegalArgumentException("Decision not found: " + decisionId));
        if (!decision.getUserId().equals(userId)) {
            throw new AccessDeniedException("You do not own this decision.");
        }
        return decision;
    }

    private ArchitectureDecisionResponse buildResponse(ArchitectureDecision d) {
        var alternatives = alternativeRepository.findByDecisionIdOrderBySortOrderAsc(d.getId());
        var reviews = reviewRepository.findByDecisionIdOrderByCreatedAtAsc(d.getId());
        return ArchitectureDecisionResponse.fromEntity(d, alternatives, reviews);
    }
}

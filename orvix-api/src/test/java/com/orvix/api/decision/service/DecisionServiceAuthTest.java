package com.orvix.api.decision.service;

import com.orvix.api.decision.entity.ArchitectureDecision;
import com.orvix.api.decision.entity.DecisionStatus;
import com.orvix.api.decision.repository.*;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.catalog.entity.CompanyEnrollment;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.team.repository.TeamRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

/**
 * Regression tests for the architecture-decision authorization fixes.
 * competencyService and outcomeService are intentionally null: they are only invoked inside
 * best-effort try/catch blocks that run after the authorization checks, so the NPE they would
 * raise is swallowed and never reached on the deny paths under test.
 */
@ExtendWith(MockitoExtension.class)
class DecisionServiceAuthTest {

    @Mock private DecisionScenarioRepository scenarioRepository;
    @Mock private ArchitectureDecisionRepository decisionRepository;
    @Mock private DecisionAlternativeRepository alternativeRepository;
    @Mock private DecisionReviewRepository reviewRepository;
    @Mock private UserRepository userRepository;
    @Mock private CompanyEnrollmentRepository enrollmentRepository;
    @Mock private TeamRepository teamRepository;

    private DecisionService service;

    private UUID ownerId;
    private UUID otherEngineerId;
    private UUID staffId;
    private UUID companyId;

    @BeforeEach
    void setUp() {
        service = new DecisionService(scenarioRepository, decisionRepository, alternativeRepository,
                reviewRepository, null, null, userRepository, enrollmentRepository, teamRepository, event -> {});

        ownerId = UUID.randomUUID();
        otherEngineerId = UUID.randomUUID();
        staffId = UUID.randomUUID();
        companyId = UUID.randomUUID();

        user(ownerId, Role.ENGINEER);
        user(otherEngineerId, Role.ENGINEER);
        user(staffId, Role.REVIEWER);
    }

    private void user(UUID id, Role role) {
        User u = new User(id, id + "@t.io", "h", role, LocalDateTime.now());
        lenient().when(userRepository.findById(id)).thenReturn(Optional.of(u));
    }

    private ArchitectureDecision decision(DecisionStatus status) {
        ArchitectureDecision d = new ArchitectureDecision();
        d.setId(UUID.randomUUID());
        d.setUserId(ownerId);
        d.setCompanyId(companyId);
        d.setStatus(status);
        d.setTitle("ADR");
        lenient().when(decisionRepository.findById(d.getId())).thenReturn(Optional.of(d));
        lenient().when(decisionRepository.save(any(ArchitectureDecision.class))).thenAnswer(i -> i.getArgument(0));
        lenient().when(alternativeRepository.findByDecisionIdOrderBySortOrderAsc(d.getId())).thenReturn(java.util.List.of());
        lenient().when(reviewRepository.findByDecisionIdOrderByCreatedAtAsc(d.getId())).thenReturn(java.util.List.of());
        return d;
    }

    @Test
    void engineerCannotRejectAnotherEngineersDecision() {
        ArchitectureDecision d = decision(DecisionStatus.UNDER_REVIEW);
        assertThatThrownBy(() -> service.rejectDecision(otherEngineerId, d.getId(), "no"))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void ownerCannotSelfAcceptOwnDecision() {
        ArchitectureDecision d = decision(DecisionStatus.UNDER_REVIEW);
        // Owner is ENGINEER — even if they were staff, self-accept is forbidden.
        assertThatThrownBy(() -> service.acceptDecision(ownerId, d.getId()))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void staffCanAcceptDecisionUnderReview() {
        ArchitectureDecision d = decision(DecisionStatus.UNDER_REVIEW);
        service.acceptDecision(staffId, d.getId());
        assertThat(d.getStatus()).isEqualTo(DecisionStatus.ACCEPTED);
    }

    @Test
    void staffCannotAcceptDecisionThatIsNotUnderReview() {
        ArchitectureDecision d = decision(DecisionStatus.PROPOSED);
        assertThatThrownBy(() -> service.acceptDecision(staffId, d.getId()))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void unrelatedEngineerCannotReadAnotherEngineersDecision() {
        ArchitectureDecision d = decision(DecisionStatus.UNDER_REVIEW);
        when(enrollmentRepository.findByUserId(otherEngineerId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.getDecision(otherEngineerId, d.getId()))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void companyPeerCanReadDecisionButOwnerCanToo() {
        ArchitectureDecision d = decision(DecisionStatus.UNDER_REVIEW);
        when(enrollmentRepository.findByUserId(otherEngineerId))
                .thenReturn(Optional.of(new CompanyEnrollment(UUID.randomUUID(), otherEngineerId, companyId, "ENGINEER", LocalDateTime.now())));
        // enrolled peer: allowed
        service.getDecision(otherEngineerId, d.getId());
        // owner: allowed
        service.getDecision(ownerId, d.getId());
    }

    /** N8: reviewing returns the full ADR, so an engineer outside the company must not be able to review it. */
    @Test
    void engineerOutsideTheCompanyCannotReviewAndReadADecision() {
        ArchitectureDecision d = decision(DecisionStatus.UNDER_REVIEW);
        when(enrollmentRepository.findByUserId(otherEngineerId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.reviewDecision(otherEngineerId, d.getId(),
                new com.orvix.api.decision.dto.ReviewDecisionRequest("QUESTION", "Why not Kafka?")))
                .isInstanceOf(AccessDeniedException.class);
        org.mockito.Mockito.verify(reviewRepository, org.mockito.Mockito.never()).save(any());
    }
}

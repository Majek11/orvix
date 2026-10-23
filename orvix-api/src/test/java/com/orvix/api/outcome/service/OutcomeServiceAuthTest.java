package com.orvix.api.outcome.service;

import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import com.orvix.api.competency.service.CompetencyService;
import com.orvix.api.decision.repository.ArchitectureDecisionRepository;
import com.orvix.api.outcome.dto.OutcomeResponse;
import com.orvix.api.outcome.entity.EngineeringOutcome;
import com.orvix.api.outcome.entity.OutcomeReflection;
import com.orvix.api.outcome.entity.OutcomeScenario;
import com.orvix.api.outcome.repository.EngineeringOutcomeRepository;
import com.orvix.api.outcome.repository.OutcomeReflectionRepository;
import com.orvix.api.outcome.repository.OutcomeScenarioRepository;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.catalog.entity.CompanyEnrollment;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.team.repository.TeamRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.lenient;
import static org.mockito.Mockito.when;

/** Regression tests for outcome IDOR and private-reflection leakage fixes. */
@ExtendWith(MockitoExtension.class)
class OutcomeServiceAuthTest {

    @Mock private EngineeringOutcomeRepository outcomeRepository;
    @Mock private OutcomeScenarioRepository scenarioRepository;
    @Mock private OutcomeReflectionRepository reflectionRepository;
    @Mock private ArchitectureDecisionRepository decisionRepository;
    @Mock private UserRepository userRepository;
    @Mock private CompanyEnrollmentRepository enrollmentRepository;
    @Mock private TeamRepository teamRepository;

    private OutcomeService service;

    private UUID ownerId;
    private UUID outsiderId;
    private UUID companyId;

    static class StubCompetency extends CompetencyService {
        StubCompetency() { super(null, null, null, null, null, null, null); }
    }
    static class StubTimeline extends TimelineService {
        StubTimeline() { super(null, null, null, null, null, null, null); }
        @Override public void recordEvent(UUID u, String e, UUID r) {}
    }

    @BeforeEach
    void setUp() {
        service = new OutcomeService(outcomeRepository, scenarioRepository, reflectionRepository,
                decisionRepository, new StubCompetency(), new StubTimeline(),
                userRepository, enrollmentRepository, teamRepository);
        ownerId = UUID.randomUUID();
        outsiderId = UUID.randomUUID();
        companyId = UUID.randomUUID();
        lenient().when(userRepository.findById(outsiderId))
                .thenReturn(Optional.of(new User(outsiderId, "o@t.io", "h", null, null, true, Role.ENGINEER, LocalDateTime.now())));
    }

    private EngineeringOutcome outcome() {
        EngineeringOutcome o = new EngineeringOutcome(ownerId, UUID.randomUUID(), UUID.randomUUID(), companyId, null);
        lenient().when(outcomeRepository.findById(o.getId())).thenReturn(Optional.of(o));
        OutcomeScenario scenario = new OutcomeScenario(UUID.randomUUID(), "S", "impl", "[]", "MIXED", "[]");
        lenient().when(scenarioRepository.findById(o.getOutcomeScenarioId())).thenReturn(Optional.of(scenario));
        return o;
    }

    @Test
    void outsiderNotEnrolledCannotReadOutcome() {
        EngineeringOutcome o = outcome();
        when(enrollmentRepository.findByUserId(outsiderId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.getOutcome(outsiderId, o.getId()))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void outsiderNotEnrolledCannotDumpCompanyOutcomes() {
        when(enrollmentRepository.findByUserId(outsiderId)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.getCompanyOutcomes(outsiderId, companyId))
                .isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void companyPeerSeesOutcomeButNotThePrivateReflection() {
        EngineeringOutcome o = outcome();
        when(enrollmentRepository.findByUserId(outsiderId))
                .thenReturn(Optional.of(new CompanyEnrollment(UUID.randomUUID(), outsiderId, companyId, "ENGINEER", LocalDateTime.now())));
        // Owner has a private reflection on record.
        lenient().when(reflectionRepository.findByOutcomeId(o.getId()))
                .thenReturn(Optional.of(new OutcomeReflection(o.getId(), ownerId, "a", "b", "c", "d", "YES", "e")));

        OutcomeResponse peerView = service.getOutcome(outsiderId, o.getId());
        assertThat(peerView.reflection()).isNull(); // stripped for non-owner

        OutcomeResponse ownerView = service.getOutcome(ownerId, o.getId());
        assertThat(ownerView.reflection()).isNotNull(); // owner still sees it
    }
}

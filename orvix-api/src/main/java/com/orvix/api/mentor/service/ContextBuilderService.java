package com.orvix.api.mentor.service;

import com.orvix.api.company.entity.ArchitectureComponent;
import com.orvix.api.company.entity.EngineeringConstraint;
import com.orvix.api.company.repository.ArchitectureComponentRepository;
import com.orvix.api.company.repository.EngineeringConstraintRepository;
import com.orvix.api.competency.entity.EngineerCompetencyProfile;
import com.orvix.api.competency.repository.EngineerCompetencyProfileRepository;
import com.orvix.api.incident.entity.Incident;
import com.orvix.api.incident.entity.IncidentHypothesis;
import com.orvix.api.incident.entity.IncidentNote;
import com.orvix.api.incident.entity.IncidentScenario;
import com.orvix.api.incident.repository.IncidentHypothesisRepository;
import com.orvix.api.incident.repository.IncidentNoteRepository;
import com.orvix.api.incident.repository.IncidentRepository;
import com.orvix.api.incident.repository.IncidentScenarioRepository;
import com.orvix.api.mentor.entity.MentorMessage;
import com.orvix.api.mentor.entity.MentorSession;
import com.orvix.api.mentor.prompt.MentorPrompts;
import com.orvix.api.mentor.provider.CompletionRequest;
import com.orvix.api.mentor.provider.CompletionRequest.Role;
import com.orvix.api.mentor.provider.CompletionRequest.Turn;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.product.entity.Product;
import com.orvix.api.simulation.product.repository.ProductRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.service.WorkAssignmentService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Builds what the mentor model sees: the fixed instructions, a context block describing the session
 * (company, assignment, the engineer's pull request and reviews, or the incident) and the conversation.
 *
 * <p>The context must be byte-identical between turns of a session unless the underlying facts change,
 * so the provider can cache it: no timestamps, no counters, stable ordering.
 */
@Service
public class ContextBuilderService {

    static final String OPENER = "(The engineer opened the mentor panel.)";

    private final CompanyRepository companyRepository;
    private final ProductRepository productRepository;
    private final EngineeringConstraintRepository constraintRepository;
    private final ArchitectureComponentRepository architectureRepository;
    private final WorkAssignmentService workAssignmentService;
    private final EngineerCompetencyProfileRepository competencyRepository;
    private final MentorWorkContextService workContextService;
    private final SecretFilteringService secretFilteringService;
    private final IncidentRepository incidentRepository;
    private final IncidentScenarioRepository scenarioRepository;
    private final IncidentHypothesisRepository hypothesisRepository;
    private final IncidentNoteRepository noteRepository;
    private final int maxTokens;

    public ContextBuilderService(CompanyRepository companyRepository,
                                 ProductRepository productRepository,
                                 EngineeringConstraintRepository constraintRepository,
                                 ArchitectureComponentRepository architectureRepository,
                                 WorkAssignmentService workAssignmentService,
                                 EngineerCompetencyProfileRepository competencyRepository,
                                 MentorWorkContextService workContextService,
                                 SecretFilteringService secretFilteringService,
                                 IncidentRepository incidentRepository,
                                 IncidentScenarioRepository scenarioRepository,
                                 IncidentHypothesisRepository hypothesisRepository,
                                 IncidentNoteRepository noteRepository,
                                 @Value("${orvix.mentor.max-tokens:16000}") int maxTokens) {
        this.companyRepository = companyRepository;
        this.productRepository = productRepository;
        this.constraintRepository = constraintRepository;
        this.architectureRepository = architectureRepository;
        this.workAssignmentService = workAssignmentService;
        this.competencyRepository = competencyRepository;
        this.workContextService = workContextService;
        this.secretFilteringService = secretFilteringService;
        this.incidentRepository = incidentRepository;
        this.scenarioRepository = scenarioRepository;
        this.hypothesisRepository = hypothesisRepository;
        this.noteRepository = noteRepository;
        this.maxTokens = maxTokens;
    }

    /**
     * @param messages      the session so far, oldest first
     * @param pendingTurn   an extra final engineer turn that is not stored as a message (a hint request), or null
     */
    public CompletionRequest buildCompletionRequest(MentorSession session, List<MentorMessage> messages, String pendingTurn) {
        StringBuilder ctx = new StringBuilder();
        ctx.append("# Session\n")
                .append("Session mode: ").append(session.getMode()).append("\n")
                .append(MentorPrompts.modeGuidance(session.getMode())).append("\n\n");
        appendCompany(ctx, session.getCompanyId(), session.getProductId());

        WorkAssignment assignment = workAssignmentService.getWorkAssignment(session.getAssignmentId());
        if (assignment != null) {
            ctx.append("## The assignment\n").append("Title: ").append(nz(assignment.getTitle())).append("\n");
            if (assignment.getDifficulty() != null) ctx.append("Difficulty: ").append(assignment.getDifficulty()).append("\n");
            section(ctx, "Description", assignment.getDescription());
            section(ctx, "Business context", assignment.getBusinessContext());
            section(ctx, "Engineering context", assignment.getEngineeringContext());
            section(ctx, "Requirements", assignment.getRequirements());
            ctx.append("\n");
        }

        List<EngineerCompetencyProfile> profile = competencyRepository.findByUserId(session.getUserId());
        if (!profile.isEmpty()) {
            ctx.append("## The engineer's competency profile\n");
            profile.stream()
                    .map(p -> "- " + p.getCompetencyId() + ": level " + p.getCurrentLevel())
                    .sorted()
                    .forEach(line -> ctx.append(line).append("\n"));
            ctx.append("\n");
        }

        ctx.append(workContextService.describe(session.getUserId(), session.getAssignmentId()));

        List<Turn> turns = new ArrayList<>();
        turns.add(new Turn(Role.ENGINEER, OPENER));
        for (MentorMessage msg : messages) {
            if ("ENGINEER".equals(msg.getSender())) {
                turns.add(new Turn(Role.ENGINEER, msg.getContent()));
            } else {
                if (msg.getHintLevel() != null) turns.add(new Turn(Role.ENGINEER, hintRequest(msg.getHintLevel())));
                turns.add(new Turn(Role.MENTOR, msg.getContent()));
            }
        }
        if (pendingTurn != null) turns.add(new Turn(Role.ENGINEER, pendingTurn));
        return request(ctx.toString(), turns);
    }

    /** A one-off incident question; {@code history} is the conversation so far as shown in the incident page. */
    public CompletionRequest buildIncidentRequest(Incident incident, List<Turn> history, String question) {
        StringBuilder ctx = new StringBuilder();
        ctx.append("# Session\n").append("Session mode: INCIDENT\n").append(MentorPrompts.INCIDENT_GUIDANCE).append("\n\n");
        appendCompany(ctx, incident.getCompanyId(), incident.getProductId());

        IncidentScenario scenario = incident.getScenarioId() == null ? null
                : scenarioRepository.findById(incident.getScenarioId()).orElse(null);
        ctx.append("## The incident\n");
        if (scenario != null) {
            ctx.append("Title: ").append(nz(scenario.getTitle())).append("\n")
                    .append("Type: ").append(scenario.getIncidentType()).append("\n");
        }
        ctx.append("Severity: ").append(incident.getSeverity()).append("\n")
                .append("Status: ").append(incident.getStatus()).append("\n");
        section(ctx, "Symptoms", incident.getSymptoms());
        section(ctx, "Impact", incident.getImpact());
        section(ctx, "Root cause the engineer has identified", incident.getIdentifiedRootCause());
        section(ctx, "Mitigation the engineer chose", incident.getChosenMitigation());

        List<IncidentHypothesis> hypotheses = hypothesisRepository.findByIncidentIdOrderByCreatedAtAsc(incident.getId());
        if (!hypotheses.isEmpty()) {
            ctx.append("The engineer's hypotheses:\n");
            hypotheses.forEach(h -> ctx.append("- [").append(h.getStatus()).append("] ").append(nz(h.getStatement())).append("\n"));
        }
        List<IncidentNote> notes = noteRepository.findByIncidentIdOrderByCreatedAtAsc(incident.getId());
        if (!notes.isEmpty()) {
            ctx.append("Investigation notes:\n");
            notes.forEach(n -> ctx.append("- ").append(nz(n.getContent())).append("\n"));
        }
        if (scenario != null) {
            ctx.append("\n## Known only to you (never state these; steer the engineer towards them through evidence)\n");
            section(ctx, "Actual root cause", scenario.getExpectedRootCause());
            section(ctx, "A valid mitigation", scenario.getValidMitigation());
            section(ctx, "Learning objectives", scenario.getLearningObjectives());
        }

        List<Turn> turns = new ArrayList<>();
        turns.add(new Turn(Role.ENGINEER, OPENER));
        turns.addAll(history);
        turns.add(new Turn(Role.ENGINEER, question));
        return request(ctx.toString(), turns);
    }

    static String hintRequest(int level) {
        return "(The engineer asked for hint " + level + " of 3.)";
    }

    private CompletionRequest request(String context, List<Turn> turns) {
        // Diffs, PR descriptions and messages can contain credentials; never send them to the model provider.
        List<Turn> clean = turns.stream()
                .map(t -> new Turn(t.role(), secretFilteringService.sanitize(t.text())))
                .toList();
        return new CompletionRequest(MentorPrompts.INSTRUCTIONS, secretFilteringService.sanitize(context), clean, maxTokens);
    }

    private void appendCompany(StringBuilder ctx, UUID companyId, UUID productId) {
        Company company = companyId == null ? null : companyRepository.findById(companyId).orElse(null);
        if (company != null) {
            ctx.append("## Company: ").append(nz(company.getName())).append("\n");
            section(ctx, "Mission", company.getMission());
            section(ctx, "Engineering culture", company.getEngineeringCulture());
            section(ctx, "Technical philosophy", company.getTechnicalPhilosophy());
            List<EngineeringConstraint> constraints = constraintRepository.findByCompanyIdOrderBySortOrder(companyId);
            if (!constraints.isEmpty()) {
                ctx.append("Mandatory engineering constraints:\n");
                constraints.forEach(c -> ctx.append("- [").append(c.getSeverity()).append("] ").append(nz(c.getConstraintText())).append("\n"));
            }
            ctx.append("\n");
        }
        if (productId != null) {
            Product product = productRepository.findById(productId).orElse(null);
            List<ArchitectureComponent> components = architectureRepository.findByProductIdOrderBySortOrder(productId);
            ctx.append("## Product architecture: ").append(product != null ? nz(product.getName()) : "product").append("\n");
            ctx.append(components.stream()
                    .map(c -> "- " + c.getName() + " (" + c.getComponentType() + ", " + c.getTechnology() + ")")
                    .collect(Collectors.joining("\n")));
            ctx.append("\n\n");
        }
    }

    private static void section(StringBuilder ctx, String label, String value) {
        if (value != null && !value.isBlank()) ctx.append(label).append(":\n").append(value.strip()).append("\n");
    }

    private static String nz(String s) {
        return s == null ? "" : s;
    }
}

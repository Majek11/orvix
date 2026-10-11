package com.orvix.api.mentor.service;

import com.orvix.api.company.entity.ArchitectureComponent;
import com.orvix.api.company.entity.EngineeringConstraint;
import com.orvix.api.company.repository.ArchitectureComponentRepository;
import com.orvix.api.company.repository.EngineeringConstraintRepository;
import com.orvix.api.competency.entity.EngineerCompetencyProfile;
import com.orvix.api.competency.repository.EngineerCompetencyProfileRepository;
import com.orvix.api.engineering.review.entity.EngineeringReview;
import com.orvix.api.engineering.review.repository.EngineeringReviewRepository;
import com.orvix.api.github.entity.WorkRepositoryLink;
import com.orvix.api.github.repository.WorkRepositoryLinkRepository;
import com.orvix.api.mentor.entity.MentorMessage;
import com.orvix.api.mentor.entity.MentorMode;
import com.orvix.api.mentor.entity.MentorSession;
import com.orvix.api.mentor.prompt.MentorPromptRegistry;
import com.orvix.api.mentor.provider.CompletionRequest;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.product.entity.Product;
import com.orvix.api.simulation.product.repository.ProductRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.service.WorkAssignmentService;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class ContextBuilderService {

    private final CompanyRepository companyRepository;
    private final ProductRepository productRepository;
    private final EngineeringConstraintRepository constraintRepository;
    private final ArchitectureComponentRepository architectureRepository;
    private final WorkAssignmentService workAssignmentService;
    private final EngineerCompetencyProfileRepository competencyRepository;
    private final WorkRepositoryLinkRepository linkRepository;
    private final EngineeringReviewRepository engineeringReviewRepository;
    private final MentorPromptRegistry promptRegistry;
    private final SecretFilteringService secretFilteringService;
    private final MentorRateLimiterService rateLimiterService;
    private final com.orvix.api.incident.repository.IncidentRepository incidentRepository;

    public ContextBuilderService(CompanyRepository companyRepository,
                                 ProductRepository productRepository,
                                 EngineeringConstraintRepository constraintRepository,
                                 ArchitectureComponentRepository architectureRepository,
                                 WorkAssignmentService workAssignmentService,
                                 EngineerCompetencyProfileRepository competencyRepository,
                                 WorkRepositoryLinkRepository linkRepository,
                                 EngineeringReviewRepository engineeringReviewRepository,
                                 MentorPromptRegistry promptRegistry,
                                 SecretFilteringService secretFilteringService,
                                 MentorRateLimiterService rateLimiterService,
                                 com.orvix.api.incident.repository.IncidentRepository incidentRepository) {
        this.companyRepository = companyRepository;
        this.productRepository = productRepository;
        this.constraintRepository = constraintRepository;
        this.architectureRepository = architectureRepository;
        this.workAssignmentService = workAssignmentService;
        this.competencyRepository = competencyRepository;
        this.linkRepository = linkRepository;
        this.engineeringReviewRepository = engineeringReviewRepository;
        this.promptRegistry = promptRegistry;
        this.secretFilteringService = secretFilteringService;
        this.rateLimiterService = rateLimiterService;
        this.incidentRepository = incidentRepository;
    }

    public CompletionRequest buildCompletionRequest(MentorSession session, List<MentorMessage> recentMessages, String currentEngineerInput) {
        Company company = companyRepository.findById(session.getCompanyId()).orElse(null);
        String companyName = company != null ? company.getName() : "Orvix Engineering";
        String mission = company != null && company.getMission() != null ? company.getMission() : "Build robust scalable software";
        String culture = company != null && company.getEngineeringCulture() != null ? company.getEngineeringCulture() : "High reliability, careful trade-off evaluation";
        String techPhilosophy = company != null && company.getTechnicalPhilosophy() != null ? company.getTechnicalPhilosophy() : "Resilience and clean APIs";

        // Constraints
        List<EngineeringConstraint> constraints = constraintRepository.findByCompanyIdOrderBySortOrder(session.getCompanyId());
        String constraintsSummary = constraints.stream()
                .map(c -> "- [" + c.getSeverity() + "] " + c.getConstraintText())
                .collect(Collectors.joining("\n"));
        if (constraintsSummary.isBlank()) constraintsSummary = "Standard software engineering principles.";

        // Product & Architecture
        String productArch = "N/A";
        if (session.getProductId() != null) {
            Product product = productRepository.findById(session.getProductId()).orElse(null);
            List<ArchitectureComponent> components = architectureRepository.findByProductIdOrderBySortOrder(session.getProductId());
            String compList = components.stream()
                    .map(c -> c.getName() + " (" + c.getComponentType() + " - " + c.getTechnology() + ")")
                    .collect(Collectors.joining(", "));
            productArch = (product != null ? product.getName() : "Product") + " Components: " + (compList.isEmpty() ? "Standard Services" : compList);
        }

        // Competencies
        List<EngineerCompetencyProfile> profile = competencyRepository.findByUserId(session.getUserId());
        String competencyDevAreas = profile.isEmpty() ? "General Software Engineering, Error Handling" :
                profile.stream().map(p -> "Competency: " + p.getCompetencyId() + " (Level: " + p.getCurrentLevel() + ")").collect(Collectors.joining(", "));

        // Assignment
        WorkAssignment assignment = workAssignmentService.getWorkAssignment(session.getAssignmentId());
        String assignmentTitle = assignment != null ? assignment.getTitle() : "Engineering Assignment";
        String assignmentDesc = assignment != null ? assignment.getDescription() : "";
        String engContext = assignment != null ? assignment.getEngineeringContext() : "";

        // Review Feedback Context if in REVIEW_RESPONSE mode
        String reviewFeedbackSummary = "No recent review comments.";
        if (session.getMode() == MentorMode.REVIEW_RESPONSE) {
            Optional<WorkRepositoryLink> linkOpt = linkRepository.findByAssignmentId(session.getAssignmentId());
            if (linkOpt.isPresent()) {
                Optional<EngineeringReview> reviewOpt = engineeringReviewRepository.findFirstByWorkRepositoryLinkIdOrderByIterationNumberDesc(linkOpt.get().getId());
                if (reviewOpt.isPresent()) {
                    EngineeringReview latestReview = reviewOpt.get();
                    reviewFeedbackSummary = "Decision: " + latestReview.getDecision() + "\nAssessment: " + latestReview.getOverallAssessment();
                }
            }
        }

        // Select prompt template & populate based on mode
        String template = promptRegistry.getPrompt(session.getMode(), "v1");
        String systemPrompt = switch (session.getMode()) {
            case BEFORE_WORK -> String.format(template, companyName, assignmentTitle, mission, culture, techPhilosophy, constraintsSummary, productArch, competencyDevAreas);
            case DURING_WORK -> String.format(template, companyName, assignmentTitle, constraintsSummary, productArch);
            case AFTER_SUBMISSION -> String.format(template, companyName, assignmentTitle);
            case REVIEW_RESPONSE -> String.format(template, companyName, assignmentTitle, reviewFeedbackSummary);
        };

        // Sanitize secret content
        systemPrompt = secretFilteringService.sanitize(systemPrompt);

        // Build User Prompt Thread Context
        StringBuilder userPromptBuilder = new StringBuilder();
        userPromptBuilder.append("ASSIGNMENT DETAILS:\n").append(assignmentDesc).append("\n").append(engContext).append("\n\n");

        if (session.getCompanyId() != null) {
            incidentRepository.findFirstByUserIdAndCompanyIdOrderByCreatedAtDesc(session.getUserId(), session.getCompanyId())
                    .ifPresent(inc -> {
                        userPromptBuilder.append("ACTIVE INCIDENT CONTEXT:\n")
                                .append("Severity: ").append(inc.getSeverity()).append("\n")
                                .append("Status: ").append(inc.getStatus()).append("\n")
                                .append("Symptoms: ").append(inc.getSymptoms()).append("\n")
                                .append("Impact: ").append(inc.getImpact()).append("\n\n");
                    });
        }

        userPromptBuilder.append("SESSION MODE: ").append(session.getMode()).append("\n");
        userPromptBuilder.append("HINT LEVEL: ").append(session.getCurrentHintLevel()).append("\n\n");
        userPromptBuilder.append("CONVERSATION THREAD:\n");

        for (MentorMessage msg : recentMessages) {
            userPromptBuilder.append(msg.getSender()).append(" [").append(msg.getResponseType() != null ? msg.getResponseType() : "MSG").append("]: ")
                    .append(msg.getContent()).append("\n");
        }

        if (currentEngineerInput != null && !currentEngineerInput.isBlank()) {
            userPromptBuilder.append("ENGINEER: ").append(currentEngineerInput).append("\n");
        }

        String userPrompt = secretFilteringService.sanitize(userPromptBuilder.toString());
        userPrompt = rateLimiterService.trimContext(userPrompt);

        return new CompletionRequest(systemPrompt, userPrompt, 1000, 0.7);
    }
}

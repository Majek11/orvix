package com.orvix.api.engineering.review.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.audit.service.AuditService;
import com.orvix.api.engineering.review.dto.*;
import com.orvix.api.engineering.review.entity.*;
import com.orvix.api.engineering.review.repository.*;
import com.orvix.api.github.entity.GitHubPullRequestEntity;
import com.orvix.api.github.entity.GitHubRepositoryEntity;
import com.orvix.api.github.entity.WorkRepositoryLink;
import com.orvix.api.github.entity.WorkState;
import com.orvix.api.github.repository.GitHubPullRequestRepository;
import com.orvix.api.github.repository.GitHubRepositoryRepository;
import com.orvix.api.github.repository.WorkRepositoryLinkRepository;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.product.entity.Product;
import com.orvix.api.simulation.product.repository.ProductRepository;
import com.orvix.api.simulation.sprint.entity.Sprint;
import com.orvix.api.simulation.sprint.repository.SprintRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.entity.WorkCategory;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import com.orvix.api.simulation.work.repository.WorkCategoryRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class EngineeringReviewService {

    private final EngineeringReviewRepository reviewRepository;
    private final EngineeringReviewDimensionRepository dimensionRepository;
    private final EngineeringReviewFileCommentRepository fileCommentRepository;
    private final WorkRepositoryLinkRepository linkRepository;
    private final GitHubPullRequestRepository pullRequestRepository;
    private final GitHubRepositoryRepository repositoryRepository;
    private final EngineerAssignmentRepository engineerAssignmentRepository;
    private final WorkAssignmentRepository workAssignmentRepository;
    private final WorkCategoryRepository workCategoryRepository;
    private final SprintRepository sprintRepository;
    private final TeamRepository teamRepository;
    private final CompanyRepository companyRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final TimelineService timelineService;
    private final AuditService auditService;
    private final ObjectMapper objectMapper;
    private final com.orvix.api.competency.service.CompetencyService competencyService;

    private final org.springframework.context.ApplicationEventPublisher events;

    public EngineeringReviewService(EngineeringReviewRepository reviewRepository,
                                    EngineeringReviewDimensionRepository dimensionRepository,
                                    EngineeringReviewFileCommentRepository fileCommentRepository,
                                    WorkRepositoryLinkRepository linkRepository,
                                    GitHubPullRequestRepository pullRequestRepository,
                                    GitHubRepositoryRepository repositoryRepository,
                                    EngineerAssignmentRepository engineerAssignmentRepository,
                                    WorkAssignmentRepository workAssignmentRepository,
                                    WorkCategoryRepository workCategoryRepository,
                                    SprintRepository sprintRepository,
                                    TeamRepository teamRepository,
                                    CompanyRepository companyRepository,
                                    ProductRepository productRepository,
                                    UserRepository userRepository,
                                    TimelineService timelineService,
                                    AuditService auditService,
                                    ObjectMapper objectMapper,
                                    com.orvix.api.competency.service.CompetencyService competencyService,
                                    org.springframework.context.ApplicationEventPublisher events) {
        this.events = events;
        this.reviewRepository = reviewRepository;
        this.dimensionRepository = dimensionRepository;
        this.fileCommentRepository = fileCommentRepository;
        this.linkRepository = linkRepository;
        this.pullRequestRepository = pullRequestRepository;
        this.repositoryRepository = repositoryRepository;
        this.engineerAssignmentRepository = engineerAssignmentRepository;
        this.workAssignmentRepository = workAssignmentRepository;
        this.workCategoryRepository = workCategoryRepository;
        this.sprintRepository = sprintRepository;
        this.teamRepository = teamRepository;
        this.companyRepository = companyRepository;
        this.productRepository = productRepository;
        this.userRepository = userRepository;
        this.timelineService = timelineService;
        this.auditService = auditService;
        this.objectMapper = objectMapper;
        this.competencyService = competencyService;
    }

    /**
     * Reviewing another engineer's work (and, critically, writing competency evidence to their
     * progression record) is a privileged action. Only users with a reviewer-class DB role may
     * see the review queue, claim work, or submit reviews. Self-signup users are ENGINEER and are
     * therefore blocked — this closes the "second account grades my own work / farms competency"
     * escalation path. The DB role (not the JWT claim) is authoritative here.
     */
    private void requireReviewerRole(UUID currentUserId) {
        User currentUser = userRepository.findById(currentUserId).orElse(null);
        boolean isReviewer = currentUser != null && (
                currentUser.getRole() == com.orvix.api.identity.entity.Role.ADMIN
                || currentUser.getRole() == com.orvix.api.identity.entity.Role.REVIEWER
                || currentUser.getRole() == com.orvix.api.identity.entity.Role.FACILITATOR);
        if (!isReviewer) {
            throw new AccessDeniedException("Only reviewers, facilitators or admins may perform engineering reviews.");
        }
    }

    @Transactional(readOnly = true)
    public List<ReviewQueueItemDTO> getReviewQueue(UUID currentUserId) {
        requireReviewerRole(currentUserId);
        List<WorkRepositoryLink> activeLinks = linkRepository.findAll().stream()
            .filter(link -> link.getWorkState() == WorkState.PR_SUBMITTED
                || link.getWorkState() == WorkState.UNDER_REVIEW
                || link.getWorkState() == WorkState.UPDATED)
            .toList();

        List<ReviewQueueItemDTO> queue = new ArrayList<>();

        for (WorkRepositoryLink link : activeLinks) {
            EngineerAssignment assignment = engineerAssignmentRepository.findById(link.getAssignmentId()).orElse(null);
            if (assignment == null) continue;

            // Optional: Filter out own assignments so engineers don't see their own work in review queue
            // (or keep them but enforce self-review check on claim/submit)
            User engineer = userRepository.findById(assignment.getUserId()).orElse(null);
            String engineerEmail = engineer != null ? engineer.getEmail() : "Engineer";
            String engineerName = engineerEmail.contains("@") ? engineerEmail.substring(0, engineerEmail.indexOf('@')) : engineerEmail;

            WorkAssignment work = workAssignmentRepository.findById(assignment.getWorkAssignmentId()).orElse(null);
            if (work == null) continue;

            WorkCategory category = workCategoryRepository.findById(work.getCategoryId()).orElse(null);
            Sprint sprint = sprintRepository.findById(work.getSprintId()).orElse(null);
            Team team = sprint != null ? teamRepository.findById(sprint.getTeamId()).orElse(null) : null;
            Company company = team != null ? companyRepository.findById(team.getCompanyId()).orElse(null) : null;
            
            GitHubRepositoryEntity repo = repositoryRepository.findById(link.getGithubRepositoryId()).orElse(null);
            Product product = repo != null ? productRepository.findById(repo.getId()).orElse(null) : null;

            GitHubPullRequestEntity pr = pullRequestRepository.findByWorkRepositoryLinkId(link.getId()).orElse(null);

            long reviewCount = reviewRepository.countByWorkRepositoryLinkId(link.getId());
            int iterationNumber = (int) reviewCount + 1;

            queue.add(new ReviewQueueItemDTO(
                link.getId(),
                assignment.getId(),
                work.getTitle(),
                category != null ? category.getDisplayName() : "Engineering Work",
                work.getDifficulty(),
                assignment.getUserId(),
                engineerName,
                null, // engineerEmail withheld: do not expose engineers' email addresses in the review queue
                company != null ? company.getName() : "Orvix Org",
                team != null ? team.getName() : "Engineering Team",
                product != null ? product.getName() : "Software Platform",
                sprint != null ? sprint.getTitle() : "Current Sprint",
                repo != null ? repo.getFullName() : "repository",
                pr != null ? pr.getPrNumber() : 0,
                pr != null ? pr.getTitle() : work.getTitle(),
                pr != null ? pr.getHtmlUrl() : "#",
                link.getWorkState().name(),
                iterationNumber,
                pr != null ? pr.getCreatedAt() : link.getCreatedAt()
            ));
        }

        return queue;
    }

    @Transactional
    public void claimReview(UUID currentUserId, UUID linkId) {
        requireReviewerRole(currentUserId);
        WorkRepositoryLink link = linkRepository.findById(linkId)
            .orElseThrow(() -> new IllegalArgumentException("Review queue entry not found: " + linkId));

        EngineerAssignment assignment = engineerAssignmentRepository.findById(link.getAssignmentId())
            .orElseThrow(() -> new IllegalStateException("Associated assignment not found."));

        if (assignment.getUserId().equals(currentUserId)) {
            throw new AccessDeniedException("Engineers cannot claim or review their own work.");
        }

        // Only work that has been submitted for review may enter review. This prevents an
        // already-APPROVED link being reset to UNDER_REVIEW to re-open it for more evidence.
        if (link.getWorkState() != WorkState.PR_SUBMITTED && link.getWorkState() != WorkState.UPDATED) {
            throw new IllegalStateException("This work is not awaiting review and cannot be claimed.");
        }

        link.setWorkState(WorkState.UNDER_REVIEW);
        link.setClaimedBy(currentUserId);
        linkRepository.save(link);

        auditService.logEvent(currentUserId, "ENGINEERING_REVIEW_CLAIMED", "Claimed review for link " + linkId);
    }

    @Transactional
    public EngineeringReviewDTO submitReview(UUID reviewerId, UUID linkId, CreateReviewRequest request) {
        requireReviewerRole(reviewerId);
        // Locked: concurrent submissions for the same work are serialised; the second sees the new state.
        WorkRepositoryLink link = linkRepository.lockById(linkId)
            .orElseThrow(() -> new IllegalArgumentException("Review queue entry not found: " + linkId));

        EngineerAssignment assignment = engineerAssignmentRepository.findById(link.getAssignmentId())
            .orElseThrow(() -> new IllegalStateException("Associated assignment not found."));

        // ENFORCE SERVER-SIDE SELF-REVIEW PREVENTION
        if (assignment.getUserId().equals(reviewerId)) {
            throw new IllegalArgumentException("Engineers cannot review their own work.");
        }

        // Reviews may only be written against work that is actually in a review state. This blocks
        // grading ASSIGNED (never-submitted) work or re-grading already-APPROVED work to farm evidence.
        if (link.getWorkState() != WorkState.PR_SUBMITTED
                && link.getWorkState() != WorkState.UNDER_REVIEW
                && link.getWorkState() != WorkState.UPDATED) {
            throw new IllegalStateException("This work is not currently open for review.");
        }
        // Claimed work is reviewed by the reviewer who claimed it (administrators may step in).
        if (link.getClaimedBy() != null && !link.getClaimedBy().equals(reviewerId)) {
            User current = userRepository.findById(reviewerId).orElse(null);
            if (current == null || current.getRole() != com.orvix.api.identity.entity.Role.ADMIN) {
                throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
                        "Another reviewer has claimed this work.");
            }
        }

        User reviewer = userRepository.findById(reviewerId).orElse(null);
        // Store a display name, never the reviewer's raw email address (it is returned to the
        // reviewed engineer via getReviewHistoryForAssignment).
        String reviewerName = "Senior Engineer";
        if (reviewer != null) {
            if (reviewer.getFirstName() != null && !reviewer.getFirstName().isBlank()) {
                reviewerName = reviewer.getFirstName()
                        + (reviewer.getLastName() != null ? " " + reviewer.getLastName() : "");
            } else if (reviewer.getEmail() != null && reviewer.getEmail().contains("@")) {
                reviewerName = reviewer.getEmail().substring(0, reviewer.getEmail().indexOf('@'));
            }
        }

        GitHubPullRequestEntity pr = pullRequestRepository.findByWorkRepositoryLinkId(link.getId()).orElse(null);

        long reviewCount = reviewRepository.countByWorkRepositoryLinkId(link.getId());
        int iterationNumber = (int) reviewCount + 1;

        EngineeringReview review = new EngineeringReview(
            UUID.randomUUID(),
            link.getId(),
            pr != null ? pr.getId() : null,
            reviewerId,
            ReviewerType.HUMAN,
            reviewerName,
            iterationNumber,
            request.decision(),
            request.overallAssessment(),
            toJson(request.strengths()),
            toJson(request.concerns()),
            toJson(request.questions()),
            toJson(request.suggestions()),
            toJson(request.requiredChanges()),
            toJson(request.optionalImprovements()),
            OffsetDateTime.now()
        );

        review = reviewRepository.saveAndFlush(review);

        // Save dimension evaluations
        List<ReviewDimensionDTO> savedDims = new ArrayList<>();
        if (request.dimensions() != null) {
            for (ReviewDimensionRequest dimReq : request.dimensions()) {
                EngineeringReviewDimension dim = new EngineeringReviewDimension(
                    UUID.randomUUID(),
                    review.getId(),
                    dimReq.dimension(),
                    dimReq.status(),
                    dimReq.notes()
                );
                dim = dimensionRepository.save(dim);
                savedDims.add(new ReviewDimensionDTO(dim.getDimension(), dim.getStatus(), dim.getNotes()));

                // Record competency evidence from dimension status
                com.orvix.api.competency.entity.CompetencyAssessmentLevel compLevel = switch (dimReq.status()) {
                    case SATISFIED -> com.orvix.api.competency.entity.CompetencyAssessmentLevel.CAPABLE;
                    case NEEDS_IMPROVEMENT -> com.orvix.api.competency.entity.CompetencyAssessmentLevel.DEVELOPING;
                    case CRITICAL_CONCERN -> com.orvix.api.competency.entity.CompetencyAssessmentLevel.INTRODUCED;
                    default -> com.orvix.api.competency.entity.CompetencyAssessmentLevel.NOT_OBSERVED;
                };

                if (compLevel != com.orvix.api.competency.entity.CompetencyAssessmentLevel.NOT_OBSERVED) {
                    String dimName = dimReq.dimension().name();
                    String mappedCompKey = switch (dimName) {
                        case "ARCHITECTURE" -> "SYSTEM_DESIGN";
                        case "CORRECTNESS" -> "MAINTAINABILITY";
                        case "ENGINEERING_DECISIONS" -> "ENGINEERING_COMMUNICATION";
                        case "EDGE_CASES" -> "ERROR_HANDLING";
                        default -> dimName;
                    };
                    try {
                        competencyService.recordEvidence(
                            assignment.getUserId(),
                            mappedCompKey,
                            review.getId(),
                            assignment.getWorkAssignmentId(),
                            compLevel,
                            dimReq.notes() != null && !dimReq.notes().isBlank() ? dimReq.notes() : "Review observation for " + dimName,
                            "REVIEW"
                        );
                    } catch (Exception ignored) {}
                }
            }
        }

        // Process explicit competency evaluations if provided
        if (request.competencyEvaluations() != null) {
            for (var compEval : request.competencyEvaluations()) {
                try {
                    competencyService.recordEvidence(
                        assignment.getUserId(),
                        compEval.competencyKey(),
                        review.getId(),
                        assignment.getWorkAssignmentId(),
                        compEval.assessmentLevel(),
                        compEval.observation(),
                        "REVIEW"
                    );
                } catch (Exception ignored) {}
            }
        }

        // Save file comments
        List<ReviewFileCommentDTO> savedComments = new ArrayList<>();
        if (request.fileComments() != null) {
            for (ReviewFileCommentRequest commentReq : request.fileComments()) {
                EngineeringReviewFileComment comment = new EngineeringReviewFileComment(
                    UUID.randomUUID(),
                    review.getId(),
                    commentReq.filePath(),
                    commentReq.lineRange(),
                    commentReq.concern(),
                    commentReq.question(),
                    commentReq.suggestion(),
                    OffsetDateTime.now()
                );
                comment = fileCommentRepository.save(comment);
                savedComments.add(new ReviewFileCommentDTO(
                    comment.getId(), comment.getFilePath(), comment.getLineRange(),
                    comment.getConcern(), comment.getQuestion(), comment.getSuggestion()
                ));
            }
        }

        // Update Work State transition
        if (request.decision() == ReviewDecision.APPROVED) {
            link.setWorkState(WorkState.APPROVED);
            if (pr != null) {
                pr.setStatus("APPROVED");
                pullRequestRepository.save(pr);
            }
            timelineService.recordEvent(assignment.getUserId(), "WORK_APPROVED", review.getId());
        } else if (request.decision() == ReviewDecision.CHANGES_REQUESTED) {
            link.setWorkState(WorkState.CHANGES_REQUESTED);
            if (pr != null) {
                pr.setStatus("CHANGES_REQUESTED");
                pullRequestRepository.save(pr);
            }
            timelineService.recordEvent(assignment.getUserId(), "CHANGES_REQUESTED", review.getId());
        } else {
            link.setWorkState(WorkState.UNDER_REVIEW);
            timelineService.recordEvent(assignment.getUserId(), "ENGINEERING_REVIEW_RECEIVED", review.getId());
        }
        linkRepository.save(link);

        auditService.logEvent(reviewerId, "ENGINEERING_REVIEW_SUBMITTED", "Submitted review iteration #" + iterationNumber + " with decision " + request.decision());

        String required = request.requiredChanges() != null
                ? request.requiredChanges().stream().filter(c -> c != null && !c.isBlank()).findFirst().orElse(null)
                : null;
        String subject = switch (request.decision()) {
            case APPROVED -> "Your pull request was approved";
            case CHANGES_REQUESTED -> "Changes requested on your pull request";
            case COMMENT -> "New review comments on your pull request";
        };
        events.publishEvent(new com.orvix.api.notification.ReviewNotificationEvent(
                assignment.getUserId(), subject,
                reviewerName + " reviewed your pull request" + (request.decision() == com.orvix.api.engineering.review.entity.ReviewDecision.CHANGES_REQUESTED
                        ? " and asked for changes before it can be approved." : "."),
                required != null ? required : request.overallAssessment(),
                "/journey/workspace/pull-request"));

        return mapToDTO(review, savedDims, savedComments);
    }

    @Transactional(readOnly = true)
    public List<EngineeringReviewDTO> getReviewHistoryForAssignment(UUID currentUserId, UUID assignmentId) {
        EngineerAssignment assignment = engineerAssignmentRepository.findById(assignmentId)
            .orElseThrow(() -> new IllegalArgumentException("Assignment not found: " + assignmentId));

        // Authorization check: User must be the assignment owner or authorized reviewer
        if (!assignment.getUserId().equals(currentUserId)) {
            User currentUser = userRepository.findById(currentUserId).orElse(null);
            boolean isReviewer = currentUser != null && (currentUser.getRole() == com.orvix.api.identity.entity.Role.ADMIN
                || currentUser.getRole() == com.orvix.api.identity.entity.Role.REVIEWER
                || currentUser.getRole() == com.orvix.api.identity.entity.Role.FACILITATOR);
            if (!isReviewer) {
                throw new AccessDeniedException("Unauthorized: You cannot view review feedback for another engineer's assignment.");
            }
        }

        Optional<WorkRepositoryLink> linkOpt = linkRepository.findByAssignmentId(assignmentId);
        if (linkOpt.isEmpty()) {
            return Collections.emptyList();
        }

        WorkRepositoryLink link = linkOpt.get();
        List<EngineeringReview> reviews = reviewRepository.findByWorkRepositoryLinkIdOrderByIterationNumberAsc(link.getId());

        List<EngineeringReviewDTO> dtos = new ArrayList<>();
        for (EngineeringReview rev : reviews) {
            List<ReviewDimensionDTO> dims = dimensionRepository.findByReviewId(rev.getId()).stream()
                .map(d -> new ReviewDimensionDTO(d.getDimension(), d.getStatus(), d.getNotes()))
                .toList();

            List<ReviewFileCommentDTO> comments = fileCommentRepository.findByReviewIdOrderByCreatedAtAsc(rev.getId()).stream()
                .map(c -> new ReviewFileCommentDTO(c.getId(), c.getFilePath(), c.getLineRange(), c.getConcern(), c.getQuestion(), c.getSuggestion()))
                .toList();

            dtos.add(mapToDTO(rev, dims, comments));
        }

        return dtos;
    }

    @Transactional
    public void resubmitWorkAfterChanges(UUID engineerUserId, UUID assignmentId) {
        EngineerAssignment assignment = engineerAssignmentRepository.findById(assignmentId)
            .orElseThrow(() -> new IllegalArgumentException("Assignment not found: " + assignmentId));

        if (!assignment.getUserId().equals(engineerUserId)) {
            throw new AccessDeniedException("Unauthorized: Assignment does not belong to user.");
        }

        WorkRepositoryLink link = linkRepository.findByAssignmentId(assignmentId)
            .orElseThrow(() -> new IllegalStateException("No repository linked for this assignment."));

        link.setWorkState(WorkState.UPDATED);
        linkRepository.save(link);

        timelineService.recordEvent(engineerUserId, "UPDATED_PULL_REQUEST", link.getId());
        auditService.logEvent(engineerUserId, "WORK_RESUBMITTED_AFTER_REVIEW", "Resubmitted work for assignment " + assignmentId);
    }

    private EngineeringReviewDTO mapToDTO(EngineeringReview review, List<ReviewDimensionDTO> dims, List<ReviewFileCommentDTO> comments) {
        return new EngineeringReviewDTO(
            review.getId(),
            review.getWorkRepositoryLinkId(),
            review.getGithubPullRequestId(),
            review.getReviewerId(),
            review.getReviewerType(),
            review.getReviewerName(),
            review.getIterationNumber(),
            review.getDecision(),
            review.getOverallAssessment(),
            fromJson(review.getStrengths()),
            fromJson(review.getConcerns()),
            fromJson(review.getQuestions()),
            fromJson(review.getSuggestions()),
            fromJson(review.getRequiredChanges()),
            fromJson(review.getOptionalImprovements()),
            dims,
            comments,
            review.getCreatedAt()
        );
    }

    private String toJson(List<String> items) {
        if (items == null || items.isEmpty()) return null;
        try {
            return objectMapper.writeValueAsString(items);
        } catch (Exception e) {
            return String.join("\n", items);
        }
    }

    private List<String> fromJson(String json) {
        if (json == null || json.trim().isEmpty()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            return Arrays.asList(json.split("\n"));
        }
    }
}

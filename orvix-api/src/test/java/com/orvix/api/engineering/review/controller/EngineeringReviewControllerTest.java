package com.orvix.api.engineering.review.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.engineering.review.dto.CreateReviewRequest;
import com.orvix.api.engineering.review.dto.ReviewDimensionRequest;
import com.orvix.api.engineering.review.dto.ReviewFileCommentRequest;
import com.orvix.api.engineering.review.entity.DimensionStatus;
import com.orvix.api.engineering.review.entity.ReviewDecision;
import com.orvix.api.engineering.review.entity.ReviewDimension;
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
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class EngineeringReviewControllerTest {

    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine")
            .withDatabaseName("orvix_test")
            .withUsername("orvix")
            .withPassword("secret");

    static {
        postgres.start();
    }

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("spring.flyway.clean-disabled", () -> "false");
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EngineerAssignmentRepository assignmentRepository;

    @Autowired
    private GitHubRepositoryRepository githubRepoRepository;

    @Autowired
    private WorkRepositoryLinkRepository linkRepository;

    @Autowired
    private GitHubPullRequestRepository prRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private ObjectMapper objectMapper;

    private User engineerUser;
    private User reviewerUser;
    private User otherEngineerUser;
    private String engineerToken;
    private String reviewerToken;
    private String otherEngineerToken;
    private EngineerAssignment assignment;
    private WorkRepositoryLink repoLink;

    @Autowired
    private com.orvix.api.github.repository.GitHubConnectionRepository githubConnectionRepository;

    @BeforeEach
    void setUp() {
        linkRepository.deleteAll();
        prRepository.deleteAll();
        githubRepoRepository.deleteAll();
        githubConnectionRepository.deleteAll();
        assignmentRepository.deleteAll();
        userRepository.deleteAll();

        // Create Engineer User
        engineerUser = new User(
            UUID.randomUUID(),
            "engineer-" + UUID.randomUUID().toString().substring(0, 8) + "@orvix.io",
            passwordEncoder.encode("Secret123!"),
            null, null, true,
            com.orvix.api.identity.entity.Role.ENGINEER,
            LocalDateTime.now()
        );

        // Create Reviewer User
        reviewerUser = new User(
            UUID.randomUUID(),
            "reviewer-" + UUID.randomUUID().toString().substring(0, 8) + "@orvix.io",
            passwordEncoder.encode("Secret123!"),
            null, null, true,
            com.orvix.api.identity.entity.Role.REVIEWER,
            LocalDateTime.now()
        );

        // Create Other Engineer User
        otherEngineerUser = new User(
            UUID.randomUUID(),
            "other-" + UUID.randomUUID().toString().substring(0, 8) + "@orvix.io",
            passwordEncoder.encode("Secret123!"),
            null, null, true,
            com.orvix.api.identity.entity.Role.ENGINEER,
            LocalDateTime.now()
        );

        userRepository.saveAll(List.of(engineerUser, reviewerUser, otherEngineerUser));

        engineerToken = jwtService.generateToken(engineerUser);
        reviewerToken = jwtService.generateToken(reviewerUser);
        otherEngineerToken = jwtService.generateToken(otherEngineerUser);

        // Create GitHub Connection for Engineer
        com.orvix.api.github.entity.GitHubConnection connection = new com.orvix.api.github.entity.GitHubConnection(
            UUID.randomUUID(),
            engineerUser.getId(),
            123456L,
            engineerUser.getEmail().split("@")[0],
            "https://github.com/avatar.png",
            "https://github.com/user",
            "mock_token",
            "repo"
        );
        githubConnectionRepository.save(connection);

        // Create Assignment for Engineer
        UUID seededWorkAssignmentId = UUID.fromString("b1000000-0000-0000-0000-000000000001"); // From V13
        assignment = new EngineerAssignment(
            UUID.randomUUID(),
            engineerUser.getId(),
            null,
            seededWorkAssignmentId,
            "ACTIVE",
            LocalDateTime.now()
        );
        assignmentRepository.save(assignment);

        // Create GitHub Repo entity
        GitHubRepositoryEntity repoEntity = new GitHubRepositoryEntity(
            UUID.randomUUID(),
            connection.getId(),
            123456L,
            "payflow-api",
            engineerUser.getEmail().split("@")[0] + "/payflow-api",
            engineerUser.getEmail().split("@")[0],
            "main",
            false,
            "https://github.com/orvix/payflow-api",
            OffsetDateTime.now()
        );
        githubRepoRepository.save(repoEntity);

        // Create Repository Link in PR_SUBMITTED state
        repoLink = new WorkRepositoryLink(
            UUID.randomUUID(),
            assignment.getId(),
            repoEntity.getId(),
            WorkState.PR_SUBMITTED,
            "feature/payment-retry"
        );
        linkRepository.save(repoLink);

        // Create GitHub PR
        GitHubPullRequestEntity pr = new GitHubPullRequestEntity(
            UUID.randomUUID(),
            repoLink.getId(),
            998877L,
            1,
            "Implement Payment Retry Mechanism",
            "Added exponential backoff and retry strategy",
            "https://github.com/orvix/payflow-api/pull/1",
            "feature/payment-retry",
            "main",
            engineerUser.getEmail().split("@")[0],
            "OPEN",
            OffsetDateTime.now(),
            OffsetDateTime.now()
        );
        prRepository.save(pr);
    }

    @Test
    void testGetReviewQueue_ReturnsPendingPRs() throws Exception {
        mockMvc.perform(get("/api/v1/reviews/queue")
                        .header("Authorization", "Bearer " + reviewerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].linkId", is(repoLink.getId().toString())))
                .andExpect(jsonPath("$[0].workState", is("PR_SUBMITTED")))
                .andExpect(jsonPath("$[0].prTitle", is("Implement Payment Retry Mechanism")));
    }

    @Test
    void testClaimReview_Success() throws Exception {
        mockMvc.perform(post("/api/v1/reviews/queue/" + repoLink.getId() + "/claim")
                        .header("Authorization", "Bearer " + reviewerToken))
                .andExpect(status().isOk());
    }

    @Test
    void testReviewQueue_ForbiddenForPlainEngineer() throws Exception {
        // A self-signup ENGINEER must not see the review queue (which lists other engineers' work).
        mockMvc.perform(get("/api/v1/reviews/queue")
                        .header("Authorization", "Bearer " + otherEngineerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    void testSubmitReview_ForbiddenForPlainEngineer() throws Exception {
        // A non-reviewer engineer cannot grade another engineer's work (competency-farming vector).
        CreateReviewRequest request = new CreateReviewRequest(
            "Looks great, approving.",
            List.of("Nice"), List.of(), List.of(), List.of(), List.of(), List.of(),
            ReviewDecision.APPROVED,
            List.of(new ReviewDimensionRequest(ReviewDimension.ARCHITECTURE, DimensionStatus.SATISFIED, "ok")),
            List.of()
        );
        mockMvc.perform(post("/api/v1/reviews/submissions/" + repoLink.getId() + "/reviews")
                        .header("Authorization", "Bearer " + otherEngineerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isForbidden());
    }

    @Test
    void testSelfReviewPrevention_ReturnsForbiddenOrBadRequest() throws Exception {
        CreateReviewRequest request = new CreateReviewRequest(
            "Overall looks solid, but retry exceptions should be scoped.",
            List.of("Good modular architecture"),
            List.of("Broad exception handling"),
            List.of("Should validation errors be retried?"),
            List.of("Distinguish transient errors from validation failures"),
            List.of("Catch specific PaymentProviderException"),
            List.of("Add unit tests for timeout scenario"),
            ReviewDecision.CHANGES_REQUESTED,
            List.of(new ReviewDimensionRequest(ReviewDimension.ERROR_HANDLING, DimensionStatus.NEEDS_IMPROVEMENT, "Retrying all exceptions")),
            List.of(new ReviewFileCommentRequest("PaymentService.java", "45-50", "Generic exception catch block", "Should this retry validation errors?", "Catch specific provider exceptions"))
        );

        // Engineer tries to review their own work -> MUST BE REJECTED (Forbidden / Bad Request)
        mockMvc.perform(post("/api/v1/reviews/submissions/" + repoLink.getId() + "/reviews")
                        .header("Authorization", "Bearer " + engineerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().is4xxClientError());
    }

    @Test
    void testSubmitReview_ChangesRequested_Success() throws Exception {
        CreateReviewRequest request = new CreateReviewRequest(
            "Overall implementation is good, but error handling needs refinement.",
            List.of("Clean service interface", "Good test coverage"),
            List.of("Retrying validation exceptions"),
            List.of("What happens when payment gateway returns HTTP 400?"),
            List.of("Use custom PaymentTransientException for retries"),
            List.of("Refactor catch block in PaymentService.java"),
            List.of("Log retry attempts with correlation ID"),
            ReviewDecision.CHANGES_REQUESTED,
            List.of(new ReviewDimensionRequest(ReviewDimension.ERROR_HANDLING, DimensionStatus.NEEDS_IMPROVEMENT, "Retries validation errors")),
            List.of(new ReviewFileCommentRequest("PaymentService.java", "40-48", "Catching Exception class", "Why retry validation failure?", "Filter by transient exception"))
        );

        mockMvc.perform(post("/api/v1/reviews/submissions/" + repoLink.getId() + "/reviews")
                        .header("Authorization", "Bearer " + reviewerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.iterationNumber", is(1)))
                .andExpect(jsonPath("$.decision", is("CHANGES_REQUESTED")))
                .andExpect(jsonPath("$.overallAssessment", containsString("error handling needs refinement")))
                .andExpect(jsonPath("$.dimensions", hasSize(1)))
                .andExpect(jsonPath("$.fileComments", hasSize(1)));
    }

    @Test
    void testCompleteReviewLifecycle_IterativeFeedbackToApproval() throws Exception {
        // Step 1: Reviewer submits CHANGES_REQUESTED
        CreateReviewRequest request1 = new CreateReviewRequest(
            "Initial review: Please refine exception handling and retry policy.",
            List.of("Clean code structure"),
            List.of("Catching generic Exception"),
            List.of("Should permanent 400 errors be retried?"),
            List.of("Only retry transient 5xx or connection timeouts"),
            List.of("Update catch block"),
            List.of("Add javadoc"),
            ReviewDecision.CHANGES_REQUESTED,
            List.of(new ReviewDimensionRequest(ReviewDimension.ERROR_HANDLING, DimensionStatus.NEEDS_IMPROVEMENT, "Generic retry")),
            List.of(new ReviewFileCommentRequest("PaymentService.java", "50", "Generic catch block", "Retry policy issue", "Filter transient errors"))
        );

        mockMvc.perform(post("/api/v1/reviews/submissions/" + repoLink.getId() + "/reviews")
                        .header("Authorization", "Bearer " + reviewerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request1)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.decision", is("CHANGES_REQUESTED")));

        // Step 2: Engineer views review history
        mockMvc.perform(get("/api/v1/reviews/assignments/" + assignment.getId())
                        .header("Authorization", "Bearer " + engineerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].iterationNumber", is(1)))
                .andExpect(jsonPath("$[0].decision", is("CHANGES_REQUESTED")));

        // Step 3: Other engineer tries to view history -> MUST BE FORBIDDEN
        mockMvc.perform(get("/api/v1/reviews/assignments/" + assignment.getId())
                        .header("Authorization", "Bearer " + otherEngineerToken))
                .andExpect(status().isForbidden());

        // Step 4: Engineer updates work and resubmits
        mockMvc.perform(post("/api/v1/reviews/assignments/" + assignment.getId() + "/resubmit")
                        .header("Authorization", "Bearer " + engineerToken))
                .andExpect(status().isOk());

        // Step 5: Reviewer submits APPROVED on iteration #2
        CreateReviewRequest request2 = new CreateReviewRequest(
            "Re-review iteration #2: Excellent refactoring! Transient error retry policy is properly isolated.",
            List.of("Great separation of transient vs permanent exceptions", "Comprehensive unit tests"),
            List.of(),
            List.of(),
            List.of(),
            List.of(),
            List.of("Consider metrics tracking for retry counts in production"),
            ReviewDecision.APPROVED,
            List.of(new ReviewDimensionRequest(ReviewDimension.ERROR_HANDLING, DimensionStatus.SATISFIED, "Isolated transient exceptions")),
            List.of()
        );

        mockMvc.perform(post("/api/v1/reviews/submissions/" + repoLink.getId() + "/reviews")
                        .header("Authorization", "Bearer " + reviewerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(request2)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.iterationNumber", is(2)))
                .andExpect(jsonPath("$.decision", is("APPROVED")));

        // Step 6: Engineer views updated history containing both iterations
        mockMvc.perform(get("/api/v1/reviews/assignments/" + assignment.getId())
                        .header("Authorization", "Bearer " + engineerToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].iterationNumber", is(1)))
                .andExpect(jsonPath("$[0].decision", is("CHANGES_REQUESTED")))
                .andExpect(jsonPath("$[1].iterationNumber", is(2)))
                .andExpect(jsonPath("$[1].decision", is("APPROVED")));
    }

    private CreateReviewRequest simpleReview(ReviewDecision decision) {
        return new CreateReviewRequest("Assessment", List.of("s"), List.of("i"), List.of("q"), List.of("a"),
                List.of("r"), List.of("o"), decision, List.of(), List.of());
    }

    @Test
    void claimedWorkCanOnlyBeReviewedByTheClaimingReviewer() throws Exception {
        com.orvix.api.identity.entity.User secondReviewer = userRepository.save(new com.orvix.api.identity.entity.User(
                UUID.randomUUID(), "rev2-" + UUID.randomUUID() + "@orvix.io", "h", null, null, true,
                com.orvix.api.identity.entity.Role.REVIEWER, LocalDateTime.now()));

        mockMvc.perform(post("/api/v1/reviews/queue/" + repoLink.getId() + "/claim")
                .header("Authorization", "Bearer " + reviewerToken)).andExpect(status().isOk());

        mockMvc.perform(post("/api/v1/reviews/submissions/" + repoLink.getId() + "/reviews")
                        .header("Authorization", "Bearer " + jwtService.generateToken(secondReviewer))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(simpleReview(ReviewDecision.APPROVED))))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/v1/reviews/submissions/" + repoLink.getId() + "/reviews")
                        .header("Authorization", "Bearer " + reviewerToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(simpleReview(ReviewDecision.APPROVED))))
                .andExpect(status().isCreated());
    }

    @Test
    void concurrentReviewSubmissionsProduceExactlyOneReview() throws Exception {
        String body = objectMapper.writeValueAsString(simpleReview(ReviewDecision.APPROVED));
        java.util.concurrent.Callable<Integer> attempt = () -> mockMvc.perform(
                        post("/api/v1/reviews/submissions/" + repoLink.getId() + "/reviews")
                                .header("Authorization", "Bearer " + reviewerToken)
                                .contentType(MediaType.APPLICATION_JSON).content(body))
                .andReturn().getResponse().getStatus();
        var pool = java.util.concurrent.Executors.newFixedThreadPool(4);
        var results = pool.invokeAll(List.of(attempt, attempt, attempt, attempt));
        pool.shutdown();
        long created = 0;
        for (var r : results) {
            int status = r.get();
            if (status == 201) created++;
            else org.assertj.core.api.Assertions.assertThat(status).isBetween(400, 409);
        }
        org.assertj.core.api.Assertions.assertThat(created).isEqualTo(1);
    }
}

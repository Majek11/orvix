package com.orvix.api.review.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.repository.SubmissionRepository;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.review.dto.SubmitFeedbackRequest;
import com.orvix.api.review.repository.ReviewRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class ReviewControllerIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private ExperienceRepository experienceRepository;

    @Autowired
    private SubmissionRepository submissionRepository;

    @Autowired
    private ReviewRepository reviewRepository;

    @Autowired
    private JwtService jwtService;

    private User engineerA;
    private User engineerB;
    private String tokenA;
    private String tokenB;
    private Submission submissionA;

    @BeforeEach
    void setUp() {
        reviewRepository.deleteAll();
        submissionRepository.deleteAll();
        experienceRepository.deleteAll();
        userRepository.deleteAll();

        engineerA = new User(UUID.randomUUID(), "engineera@example.com", "hash", null, null, true, com.orvix.api.identity.entity.Role.ENGINEER, LocalDateTime.now());
        engineerB = new User(UUID.randomUUID(), "engineerb@example.com", "hash", null, null, true, com.orvix.api.identity.entity.Role.ENGINEER, LocalDateTime.now());
        userRepository.save(engineerA);
        userRepository.save(engineerB);

        tokenA = "Bearer " + jwtService.generateToken(engineerA);
        tokenB = "Bearer " + jwtService.generateToken(engineerB);

        Experience exp = new Experience(UUID.randomUUID(), "System Architecture", "Design a cache.", LocalDateTime.now());
        experienceRepository.save(exp);

        submissionA = new Submission(UUID.randomUUID(), engineerA.getId(), exp.getId(), "Use Redis.", LocalDateTime.now());
        submissionRepository.save(submissionA);
    }

    private String reviewerToken() {
        User reviewer = userRepository.save(new User(UUID.randomUUID(), "reviewer@example.com", "hash", null, null, true, com.orvix.api.identity.entity.Role.REVIEWER, LocalDateTime.now()));
        return "Bearer " + jwtService.generateToken(reviewer);
    }

    /** F5 policy: another engineer must not see a peer's private submission body. */
    @Test
    void engineerCannotListOtherEngineersSubmissions() throws Exception {
        mockMvc.perform(get("/api/v1/reviews/pending").header("Authorization", tokenB))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/v1/reviews/pending/" + submissionA.getId()).header("Authorization", tokenB))
                .andExpect(status().isForbidden());
    }

    @Test
    void engineerCannotReviewAPeersSubmission() throws Exception {
        mockMvc.perform(post("/api/v1/reviews/submissions/" + submissionA.getId())
                .header("Authorization", tokenB)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SubmitFeedbackRequest("spam"))))
                .andExpect(status().isForbidden());
        org.assertj.core.api.Assertions.assertThat(reviewRepository.findBySubmissionId(submissionA.getId())).isEmpty();
    }

    @Test
    void reviewerSeesPendingWorkAndTheEngineerReceivesTheReview() throws Exception {
        String reviewer = reviewerToken();
        mockMvc.perform(get("/api/v1/reviews/pending").header("Authorization", reviewer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].submissionId").value(submissionA.getId().toString()))
                .andExpect(jsonPath("$[0].submissionContent").value("Use Redis."));
        mockMvc.perform(get("/api/v1/reviews/pending/" + submissionA.getId()).header("Authorization", reviewer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.submissionContent").value("Use Redis."));

        SubmitFeedbackRequest request = new SubmitFeedbackRequest("Great approach, but consider cache stampede.");
        mockMvc.perform(post("/api/v1/reviews/submissions/" + submissionA.getId())
                .header("Authorization", reviewer)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());

        // Reviewed work leaves the queue; a second review is refused cleanly (not a 500).
        mockMvc.perform(get("/api/v1/reviews/pending").header("Authorization", reviewer))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());
        mockMvc.perform(post("/api/v1/reviews/submissions/" + submissionA.getId())
                .header("Authorization", reviewer)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest());

        mockMvc.perform(get("/api/v1/reviews/received").header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].feedback").value("Great approach, but consider cache stampede."));
    }

    @Test
    void emptyFeedbackIsRejected() throws Exception {
        mockMvc.perform(post("/api/v1/reviews/submissions/" + submissionA.getId())
                .header("Authorization", reviewerToken())
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SubmitFeedbackRequest("   "))))
                .andExpect(status().isBadRequest());
    }

    private String tokenFor(com.orvix.api.identity.entity.Role role) {
        User u = userRepository.save(new User(UUID.randomUUID(), role + "-" + UUID.randomUUID() + "@example.com", "hash",
                null, null, true, role, LocalDateTime.now()));
        return "Bearer " + jwtService.generateToken(u);
    }

    @Test
    void adminsMayReviewButAnEngineerWhoIsAlsoAMentorMayNot() throws Exception {
        mockMvc.perform(get("/api/v1/reviews/pending").header("Authorization", tokenFor(com.orvix.api.identity.entity.Role.ADMIN)))
                .andExpect(status().isOk());
        // Being a mentor gives session-scoped context only (Meet), never the review queue.
        mockMvc.perform(get("/api/v1/reviews/pending/" + submissionA.getId()).header("Authorization", tokenB))
                .andExpect(status().isForbidden());
    }

    @Test
    void theOwnerCannotReviewTheirOwnSubmissionEvenAsAReviewer() throws Exception {
        User owner = userRepository.findById(engineerA.getId()).orElseThrow();
        owner.setRole(com.orvix.api.identity.entity.Role.REVIEWER);
        userRepository.save(owner);
        mockMvc.perform(post("/api/v1/reviews/submissions/" + submissionA.getId())
                        .header("Authorization", tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SubmitFeedbackRequest("Looks great to me"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    void concurrentReviewsOfOneSubmissionCreateExactlyOne() throws Exception {
        String body = objectMapper.writeValueAsString(new SubmitFeedbackRequest("Concurrent feedback"));
        java.util.List<java.util.concurrent.Callable<Integer>> attempts = new java.util.ArrayList<>();
        for (int i = 0; i < 4; i++) {
            String reviewer = tokenFor(com.orvix.api.identity.entity.Role.REVIEWER);
            attempts.add(() -> mockMvc.perform(post("/api/v1/reviews/submissions/" + submissionA.getId())
                    .header("Authorization", reviewer).contentType(MediaType.APPLICATION_JSON).content(body))
                    .andReturn().getResponse().getStatus());
        }
        var pool = java.util.concurrent.Executors.newFixedThreadPool(4);
        var results = pool.invokeAll(attempts);
        pool.shutdown();
        long created = 0;
        for (var r : results) {
            int status = r.get();
            if (status == 201) created++;
            else org.assertj.core.api.Assertions.assertThat(status).isIn(400, 409);
        }
        org.assertj.core.api.Assertions.assertThat(created).isEqualTo(1);
        org.assertj.core.api.Assertions.assertThat(reviewRepository.findBySubmissionId(submissionA.getId())).hasSize(1);
    }
}

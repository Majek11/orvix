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

        engineerA = new User(UUID.randomUUID(), "engineera@example.com", "hash", com.orvix.api.identity.entity.Role.ENGINEER, LocalDateTime.now());
        engineerB = new User(UUID.randomUUID(), "engineerb@example.com", "hash", com.orvix.api.identity.entity.Role.ENGINEER, LocalDateTime.now());
        userRepository.save(engineerA);
        userRepository.save(engineerB);

        tokenA = "Bearer " + jwtService.generateToken(engineerA);
        tokenB = "Bearer " + jwtService.generateToken(engineerB);

        Experience exp = new Experience(UUID.randomUUID(), "System Architecture", "Design a cache.", LocalDateTime.now());
        experienceRepository.save(exp);

        submissionA = new Submission(UUID.randomUUID(), engineerA.getId(), exp.getId(), "Use Redis.", LocalDateTime.now());
        submissionRepository.save(submissionA);
    }

    @Test
    void engineerBCanSeePendingReviews() throws Exception {
        mockMvc.perform(get("/api/v1/reviews/pending")
                .header("Authorization", tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].submissionId").value(submissionA.getId().toString()))
                .andExpect(jsonPath("$[0].submissionContent").value("Use Redis."));
    }

    @Test
    void engineerBCanSubmitReviewAndEngineerACanSeeIt() throws Exception {
        // Engineer B submits feedback
        SubmitFeedbackRequest request = new SubmitFeedbackRequest("Great approach, but consider cache stampede.");
        mockMvc.perform(post("/api/v1/reviews/submissions/" + submissionA.getId())
                .header("Authorization", tokenB)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());

        // Pending reviews should be empty for Engineer B now
        mockMvc.perform(get("/api/v1/reviews/pending")
                .header("Authorization", tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$").isEmpty());

        // Engineer A sees received review
        mockMvc.perform(get("/api/v1/reviews/received")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].feedback").value("Great approach, but consider cache stampede."));
    }
}

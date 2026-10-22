package com.orvix.api.timeline.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.repository.SubmissionRepository;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.review.dto.SubmitFeedbackRequest;
import com.orvix.api.review.repository.ReviewRepository;
import com.orvix.api.timeline.repository.TimelineEventRepository;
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
import static org.hamcrest.Matchers.hasSize;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class TimelineControllerIntegrationTest {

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
    private TimelineEventRepository timelineEventRepository;

    @Autowired
    private JwtService jwtService;

    private User engineerA;
    private User engineerB;
    private String tokenA;
    private String tokenB;
    private Experience exp;

    @BeforeEach
    void setUp() {
        timelineEventRepository.deleteAll();
        reviewRepository.deleteAll();
        submissionRepository.deleteAll();
        experienceRepository.deleteAll();
        userRepository.deleteAll();

        engineerA = new User(UUID.randomUUID(), "engineera_timeline@example.com", "hash", null, null, true, Role.ENGINEER, LocalDateTime.now());
        engineerB = new User(UUID.randomUUID(), "engineerb_timeline@example.com", "hash", null, null, true, Role.REVIEWER, LocalDateTime.now());
        userRepository.save(engineerA);
        userRepository.save(engineerB);

        tokenA = "Bearer " + jwtService.generateToken(engineerA);
        tokenB = "Bearer " + jwtService.generateToken(engineerB);

        exp = new Experience(UUID.randomUUID(), "System Architecture", "Design a cache.", LocalDateTime.now());
        experienceRepository.save(exp);
    }

    @Test
    void timelineShouldCaptureEvents() throws Exception {
        // Engineer A submits reflection
        com.orvix.api.experience.dto.SubmitReflectionRequest reflectionRequest = new com.orvix.api.experience.dto.SubmitReflectionRequest("Use Redis.");
        mockMvc.perform(post("/api/v1/experiences/" + exp.getId() + "/submissions")
                .header("Authorization", tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reflectionRequest)))
                .andExpect(status().isCreated());

        // Verify Timeline for Engineer A (1 event)
        mockMvc.perform(get("/api/v1/timeline")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].eventType").value("SUBMITTED_REFLECTION"));

        // A reviewer (legacy reviews are reviewer-only, F5) submits feedback
        Submission sub = submissionRepository.findAll().get(0);
        SubmitFeedbackRequest reviewRequest = new SubmitFeedbackRequest("Good design.");
        mockMvc.perform(post("/api/v1/reviews/submissions/" + sub.getId())
                .header("Authorization", tokenB)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(reviewRequest)))
                .andExpect(status().isCreated());

        // Verify Timeline for Engineer A (2 events: submitted + received review)
        mockMvc.perform(get("/api/v1/timeline")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].eventType").value("RECEIVED_REVIEW")) // Descending order
                .andExpect(jsonPath("$[1].eventType").value("SUBMITTED_REFLECTION"));
    }
}

package com.orvix.api.simulation.contribution.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.contribution.dto.SubmitContributionRequest;
import com.orvix.api.simulation.contribution.repository.ContributionRepository;
import com.orvix.api.simulation.contribution.repository.PullRequestRepository;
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
class ContributionControllerIntegrationTest {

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
    private EngineerAssignmentRepository engineerAssignmentRepository;

    @Autowired
    private ContributionRepository contributionRepository;

    @Autowired
    private PullRequestRepository pullRequestRepository;

    @Autowired
    private com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository enrollmentRepository;

    @Autowired
    private com.orvix.api.simulation.onboarding.repository.EngineerProfileRepository profileRepository;

    @Autowired
    private com.orvix.api.timeline.repository.TimelineEventRepository timelineEventRepository;

    @Autowired
    private com.orvix.api.simulation.work.repository.WorkAssignmentRepository workAssignmentRepository;

    @Autowired
    private JwtService jwtService;

    private User engineerA;
    private String tokenA;

    @BeforeEach
    void setUp() throws Exception {
        pullRequestRepository.deleteAll();
        contributionRepository.deleteAll();
        engineerAssignmentRepository.deleteAll();
        enrollmentRepository.deleteAll();
        profileRepository.deleteAll();
        timelineEventRepository.deleteAll();
        userRepository.deleteAll();

        workAssignmentRepository.findAll().forEach(wa -> {
            wa.setStatus("AVAILABLE");
            workAssignmentRepository.save(wa);
        });

        engineerA = new User(UUID.randomUUID(), "engineer_pr_a@example.com", "hash", null, null, true, com.orvix.api.identity.entity.Role.ENGINEER, LocalDateTime.now());
        engineerA = userRepository.saveAndFlush(engineerA);

        tokenA = "Bearer " + jwtService.generateToken(engineerA);

        com.orvix.api.simulation.onboarding.dto.OnboardingRequest request = new com.orvix.api.simulation.onboarding.dto.OnboardingRequest(
                java.util.List.of("Java"), java.util.List.of("Payments"), java.util.List.of("FinTech"), "Beginner"
        );
        mockMvc.perform(post("/api/v1/journey/onboarding")
                .header("Authorization", tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());
    }

    @Test
    void engineerCanSubmitPullRequest() throws Exception {
        // 1. Enter simulation to get assigned
        mockMvc.perform(get("/api/v1/journey/simulation")
                .header("Authorization", tokenA))
                .andExpect(status().isOk());

        // 2. Submit Pull Request
        SubmitContributionRequest prRequest = new SubmitContributionRequest(
                "feature/idempotency",
                "a1b2c3d4",
                "Add Redis Idempotency Lock",
                "Implements distributed locking to prevent duplicate charges."
        );

        mockMvc.perform(post("/api/v1/journey/contributions")
                .header("Authorization", tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(prRequest)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.title").value("Add Redis Idempotency Lock"))
                .andExpect(jsonPath("$.status").value("OPEN"));

        // 3. Get Pull Request
        mockMvc.perform(get("/api/v1/journey/contributions")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.branch").value("feature/idempotency"))
                .andExpect(jsonPath("$.status").value("OPEN"));
    }
}

package com.orvix.api.simulation.onboarding.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.onboarding.dto.OnboardingRequest;
import com.orvix.api.simulation.onboarding.repository.EngineerProfileRepository;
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
import java.util.List;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class OnboardingControllerIntegrationTest {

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
    private EngineerProfileRepository profileRepository;

    @Autowired
    private CompanyEnrollmentRepository enrollmentRepository;

    @Autowired
    private EngineerAssignmentRepository assignmentRepository;
    
    @Autowired
    private TimelineEventRepository timelineEventRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private com.orvix.api.simulation.work.repository.WorkAssignmentRepository workAssignmentRepository;

    private User engineerA;
    private String tokenA;

    @BeforeEach
    void setUp() {
        assignmentRepository.deleteAll();
        enrollmentRepository.deleteAll();
        profileRepository.deleteAll();
        timelineEventRepository.deleteAll();
        userRepository.deleteAll();

        // Reset all work assignments to AVAILABLE to avoid running out of tasks across tests
        workAssignmentRepository.findAll().forEach(wa -> {
            wa.setStatus("AVAILABLE");
            workAssignmentRepository.save(wa);
        });

        engineerA = new User(UUID.randomUUID(), "engineer_onboard_a@example.com", "hash", null, null, true, Role.ENGINEER, LocalDateTime.now());
        userRepository.save(engineerA);

        tokenA = "Bearer " + jwtService.generateToken(engineerA);
    }

    @Test
    void engineerCanCompleteOnboardingAndReceiveRecommendation() throws Exception {
        // 1. Check status (Not completed)
        mockMvc.perform(get("/api/v1/journey/onboarding/status")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(false));
        // The web app's onboarding gate reads the same fact from /auth/me.
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.onboardingCompleted").value(false));

        // 2. Submit onboarding
        OnboardingRequest request = new OnboardingRequest(
                List.of("Java"),
                List.of("Payments"),
                List.of("FinTech"),
                "Beginner"
        );

        mockMvc.perform(post("/api/v1/journey/onboarding")
                .header("Authorization", tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.companyName").value("PayFlow"))
                .andExpect(jsonPath("$.role").value("Junior Backend Engineer"))
                .andExpect(jsonPath("$.teamName").exists())
                .andExpect(jsonPath("$.sprintTitle").exists());

        // 3. Check status (Completed)
        mockMvc.perform(get("/api/v1/journey/onboarding/status")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(true));
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", tokenA))
                .andExpect(jsonPath("$.onboardingCompleted").value(true));
                
        // Verify DB state
        assert profileRepository.findAll().size() == 1;
        assert enrollmentRepository.findAll().size() == 1;
        assert assignmentRepository.findAll().size() == 1;
    }
}

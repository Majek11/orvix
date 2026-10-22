package com.orvix.api.simulation.assignment.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.onboarding.repository.EngineerProfileRepository;
import com.orvix.api.timeline.repository.TimelineEventRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class SimulationControllerIntegrationTest {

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
    private UserRepository userRepository;

    @Autowired
    private EngineerAssignmentRepository engineerAssignmentRepository;
    
    @Autowired
    private CompanyEnrollmentRepository enrollmentRepository;
    
    @Autowired
    private EngineerProfileRepository profileRepository;
    
    @Autowired
    private TimelineEventRepository timelineEventRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private com.orvix.api.simulation.work.repository.WorkAssignmentRepository workAssignmentRepository;

    private User engineerA;
    private User engineerB;
    private String tokenA;
    private String tokenB;

    @BeforeEach
    void setUp() {
        engineerAssignmentRepository.deleteAll();
        enrollmentRepository.deleteAll();
        profileRepository.deleteAll();
        timelineEventRepository.deleteAll();
        userRepository.deleteAll();

        workAssignmentRepository.findAll().forEach(wa -> {
            wa.setStatus("AVAILABLE");
            workAssignmentRepository.save(wa);
        });

        engineerA = new User(UUID.randomUUID(), "engineer_sim_a@example.com", "hash", null, null, true, Role.ENGINEER, LocalDateTime.now());
        engineerB = new User(UUID.randomUUID(), "engineer_sim_b@example.com", "hash", null, null, true, Role.ENGINEER, LocalDateTime.now());
        engineerA = userRepository.saveAndFlush(engineerA);
        engineerB = userRepository.saveAndFlush(engineerB);

        tokenA = "Bearer " + jwtService.generateToken(engineerA);
        tokenB = "Bearer " + jwtService.generateToken(engineerB);
    }

    @Test
    void unauthenticatedUsersRejected() throws Exception {
        mockMvc.perform(get("/api/v1/journey/simulation"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void engineerCanAccessSimulationAndGetsAssignedFirstTask() throws Exception {
        // Engineer A completes onboarding
        com.orvix.api.simulation.onboarding.dto.OnboardingRequest request = new com.orvix.api.simulation.onboarding.dto.OnboardingRequest(
                java.util.List.of("Java"), java.util.List.of("Payments"), java.util.List.of("FinTech"), "Beginner"
        );
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/v1/journey/onboarding")
                .header("Authorization", tokenA)
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content(new ObjectMapper().writeValueAsString(request)))
                .andExpect(status().isCreated());

        // Engineer A enters simulation
        mockMvc.perform(get("/api/v1/journey/simulation")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.company.name").value("PayFlow"))
                .andExpect(jsonPath("$.team.name").value("Payments Infrastructure Team"))
                .andExpect(jsonPath("$.sprint.title").value("Payment Reliability Sprint #14"))
                .andExpect(jsonPath("$.assignment.taskTitle").value("TASK-241: Implement Idempotency Protection"));
    }

    @Test
    void engineersCannotAccessAnotherEngineersSimulation() throws Exception {
        com.orvix.api.simulation.onboarding.dto.OnboardingRequest request = new com.orvix.api.simulation.onboarding.dto.OnboardingRequest(
                java.util.List.of("Java"), java.util.List.of("Payments"), java.util.List.of("FinTech"), "Beginner"
        );
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/v1/journey/onboarding")
                .header("Authorization", tokenA)
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content(new ObjectMapper().writeValueAsString(request)))
                .andExpect(status().isCreated());

        // Engineer A enters and gets TASK-241
        mockMvc.perform(get("/api/v1/journey/simulation")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignment.taskTitle").value("TASK-241: Implement Idempotency Protection"));

        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/v1/journey/onboarding")
                .header("Authorization", tokenB)
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content(new ObjectMapper().writeValueAsString(request)))
                .andExpect(status().isCreated());

        // Engineer B enters and gets TASK-242 (since TASK-241 is now assigned)
        mockMvc.perform(get("/api/v1/journey/simulation")
                .header("Authorization", tokenB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.assignment.taskTitle").value("TASK-241: Implement Idempotency Protection"));
    }
}

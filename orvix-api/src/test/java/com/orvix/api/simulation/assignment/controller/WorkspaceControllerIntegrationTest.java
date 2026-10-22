package com.orvix.api.simulation.assignment.controller;

import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.onboarding.repository.EngineerProfileRepository;
import com.orvix.api.timeline.repository.TimelineEventRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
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
class WorkspaceControllerIntegrationTest {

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
    private String tokenA;

    @BeforeEach
    void setUp() throws Exception {
        engineerAssignmentRepository.deleteAll();
        enrollmentRepository.deleteAll();
        profileRepository.deleteAll();
        timelineEventRepository.deleteAll();
        userRepository.deleteAll();

        workAssignmentRepository.findAll().forEach(wa -> {
            wa.setStatus("AVAILABLE");
            workAssignmentRepository.save(wa);
        });

        engineerA = new User(UUID.randomUUID(), "engineer_workspace_a@example.com", "hash", null, null, true, com.orvix.api.identity.entity.Role.ENGINEER, LocalDateTime.now());
        engineerA = userRepository.saveAndFlush(engineerA);

        tokenA = "Bearer " + jwtService.generateToken(engineerA);
        
        // Ensure user has completed onboarding to have a valid workspace assignment
        com.orvix.api.simulation.onboarding.dto.OnboardingRequest request = new com.orvix.api.simulation.onboarding.dto.OnboardingRequest(
                java.util.List.of("Java"), java.util.List.of("Payments"), java.util.List.of("FinTech"), "Beginner"
        );
        mockMvc.perform(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post("/api/v1/journey/onboarding")
                .header("Authorization", tokenA)
                .contentType(org.springframework.http.MediaType.APPLICATION_JSON)
                .content(new ObjectMapper().writeValueAsString(request)))
                .andExpect(status().isCreated());
    }

    @Test
    void unauthenticatedUsersRejected() throws Exception {
        mockMvc.perform(get("/api/v1/journey/workspace"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void engineerWithAssignmentCanAccessWorkspace() throws Exception {
        // Engineer A enters simulation -> Gets Assigned
        mockMvc.perform(get("/api/v1/journey/simulation")
                .header("Authorization", tokenA))
                .andExpect(status().isOk());

        // Access Workspace
        mockMvc.perform(get("/api/v1/journey/workspace")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.company.name").value("PayFlow"))
                .andExpect(jsonPath("$.product.name").value("PayFlow Core API"))
                .andExpect(jsonPath("$.repository.name").value("payflow-transactions-service"))
                .andExpect(jsonPath("$.assignment.businessContext").exists())
                .andExpect(jsonPath("$.assignment.engineeringContext").exists())
                .andExpect(jsonPath("$.assignment.requirements").exists());
    }
}

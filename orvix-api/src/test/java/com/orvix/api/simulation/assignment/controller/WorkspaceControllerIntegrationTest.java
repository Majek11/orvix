package com.orvix.api.simulation.assignment.controller;

import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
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
@Transactional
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
    private JwtService jwtService;

    private User engineerA;
    private String tokenA;

    @BeforeEach
    void setUp() {
        engineerAssignmentRepository.deleteAll();
        userRepository.deleteAll();

        engineerA = new User(UUID.randomUUID(), "engineer_workspace_a@example.com", "hash", LocalDateTime.now());
        userRepository.save(engineerA);

        tokenA = "Bearer " + jwtService.generateToken(engineerA.getId());
    }

    @Test
    void unauthenticatedUsersRejected() throws Exception {
        mockMvc.perform(get("/api/v1/journey/workspace"))
                .andExpect(status().isForbidden());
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
                .andExpect(jsonPath("$.task.problemStatement").exists())
                .andExpect(jsonPath("$.task.technicalContext").exists())
                .andExpect(jsonPath("$.task.acceptanceCriteria").exists());
    }
}

package com.orvix.api.competency.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import com.orvix.api.competency.service.CompetencyService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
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

import java.util.UUID;

import static org.hamcrest.Matchers.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
public class CompetencyControllerTest {

    static final PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:15-alpine")
            .withDatabaseName("testdb")
            .withUsername("test")
            .withPassword("test");

    static {
        postgres.start();
    }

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
    private PasswordEncoder passwordEncoder;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private CompetencyService competencyService;

    private User engineer;
    private String token;

    @BeforeEach
    void setUp() {
        userRepository.deleteAll();

        engineer = new User();
        engineer.setId(UUID.randomUUID());
        engineer.setCreatedAt(java.time.LocalDateTime.now());
        engineer.setEmail("engineer-" + UUID.randomUUID() + "@orvix.io");
        engineer.setPasswordHash(passwordEncoder.encode("password123"));
        engineer.setRole(Role.ENGINEER);
        engineer.setEmailVerified(true);
        engineer = userRepository.save(engineer);

        token = jwtService.generateToken(engineer);
    }

    @Test
    void testGetCompetenciesProfile() throws Exception {
        mockMvc.perform(get("/api/v1/engineer/competencies")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.userId").value(engineer.getId().toString()))
                .andExpect(jsonPath("$.allCompetencies", hasSize(12)))
                .andExpect(jsonPath("$.progressionLevelKey").value("ENGINEERING_FOUNDATION"));
    }

    @Test
    void testGetProgressionStatus() throws Exception {
        mockMvc.perform(get("/api/v1/engineer/progression")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentLevelKey").value("ENGINEERING_FOUNDATION"))
                .andExpect(jsonPath("$.nextLevelRequirements.nextLevelKey").value("ENGINEERING_CONTRIBUTOR"));
    }

    @Test
    void testGetDevelopmentAreas() throws Exception {
        mockMvc.perform(get("/api/v1/engineer/development-areas")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.developmentAreas").isArray());
    }

    @Test
    void testGetRecommendedWork() throws Exception {
        mockMvc.perform(get("/api/v1/engineer/recommended-work")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.recommendations").isArray());
    }

    @Test
    void testEvidenceAccumulationAndProgressionUpgrade() throws Exception {
        // Record evidence for 2 competencies as CAPABLE
        competencyService.recordEvidence(
                engineer.getId(),
                "API_DESIGN",
                null,
                null,
                CompetencyAssessmentLevel.CAPABLE,
                "Demonstrated clear API design",
                "REVIEW"
        );

        competencyService.recordEvidence(
                engineer.getId(),
                "DATABASE_ENGINEERING",
                null,
                null,
                CompetencyAssessmentLevel.CAPABLE,
                "Demonstrated strong database schema design",
                "REVIEW"
        );

        competencyService.recordEvidence(
                engineer.getId(),
                "TESTING",
                null,
                null,
                CompetencyAssessmentLevel.DEVELOPING,
                "Needs improvement in timeout integration tests",
                "REVIEW"
        );

        // Check progression updated to ENGINEERING_CONTRIBUTOR
        mockMvc.perform(get("/api/v1/engineer/progression")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.currentLevelKey").value("ENGINEERING_CONTRIBUTOR"));
    }
}

package com.orvix.api.simulation.catalog.controller;

import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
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
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class CatalogControllerIntegrationTest {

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
    private CompanyEnrollmentRepository enrollmentRepository;

    @Autowired
    private EngineerAssignmentRepository assignmentRepository;

    @Autowired
    private JwtService jwtService;

    private User engineerA;
    private String tokenA;

    @BeforeEach
    void setUp() {
        assignmentRepository.deleteAll();
        enrollmentRepository.deleteAll();
        userRepository.deleteAll();

        engineerA = new User(UUID.randomUUID(), "engineer_catalog_a@example.com", "hash", null, null, true, com.orvix.api.identity.entity.Role.ENGINEER, LocalDateTime.now());
        userRepository.save(engineerA);

        tokenA = "Bearer " + jwtService.generateToken(engineerA);
    }

    @Test
    void engineerCanViewCatalogAndEnroll() throws Exception {
        // 1. View Catalog
        mockMvc.perform(get("/api/v1/journey/catalog")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(13))) // every seeded company with live tickets
                .andExpect(jsonPath("$[?(@.name=='PayFlow')].brand.brandColor").exists())
                .andExpect(jsonPath("$[0].name").exists());

        // Assuming PayFlow is the first one or we can just pick one ID. 
        // We'll enroll in MarketHub which is 00000000-0000-0000-0000-000000000003
        String marketHubId = "00000000-0000-0000-0000-000000000003";

        // 2. Enroll
        mockMvc.perform(post("/api/v1/journey/companies/" + marketHubId + "/enroll")
                .header("Authorization", tokenA))
                .andExpect(status().isCreated());

        // 3. Verify Enrollment
        mockMvc.perform(get("/api/v1/journey/companies/enrolled")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("MarketHub"));
    }
}

package com.orvix.api.company.controller;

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
class CompanyWorldControllerIntegrationTest {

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

    private User engineer;
    private String token;

    @BeforeEach
    void setUp() {
        assignmentRepository.deleteAll();
        enrollmentRepository.deleteAll();
        userRepository.deleteAll();

        engineer = new User(UUID.randomUUID(), "engineer_company_world@example.com", "hash", null, null, true, com.orvix.api.identity.entity.Role.ENGINEER, LocalDateTime.now());
        userRepository.save(engineer);

        token = "Bearer " + jwtService.generateToken(engineer);
    }

    @Test
    void enrolledEngineerCanAccessCompanyWorldEndpoints() throws Exception {
        // Enroll engineer in PayFlow (00000000-0000-0000-0000-000000000001)
        String payflowId = "00000000-0000-0000-0000-000000000001";
        mockMvc.perform(post("/api/v1/journey/companies/" + payflowId + "/enroll")
                .header("Authorization", token))
                .andExpect(status().isCreated());

        // 1. GET /api/v1/company Home
        mockMvc.perform(get("/api/v1/company")
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("PayFlow"))
                .andExpect(jsonPath("$.industry").value("FinTech"))
                .andExpect(jsonPath("$.mission").exists())
                .andExpect(jsonPath("$.engineeringCulture").exists())
                .andExpect(jsonPath("$.technicalPhilosophy").exists())
                .andExpect(jsonPath("$.myTeam.name").value("Payments Infrastructure Team"))
                .andExpect(jsonPath("$.activeInitiatives.length()").value(2))
                .andExpect(jsonPath("$.engineeringConstraints.length()").value(5))
                .andExpect(jsonPath("$.history.length()").value(4));

        // 2. GET /api/v1/company/products
        mockMvc.perform(get("/api/v1/company/products")
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].name").value("PayFlow Core API"))
                .andExpect(jsonPath("$[0].businessPurpose").exists())
                .andExpect(jsonPath("$[0].technicalContext").exists());

        // 3. GET /api/v1/company/teams
        mockMvc.perform(get("/api/v1/company/teams")
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3));

        // 4. GET /api/v1/company/team (My team)
        mockMvc.perform(get("/api/v1/company/team")
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Payments Infrastructure Team"));

        // 5. GET /api/v1/company/initiatives
        mockMvc.perform(get("/api/v1/company/initiatives")
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(2));

        // 6. GET /api/v1/company/constraints
        mockMvc.perform(get("/api/v1/company/constraints")
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(5));

        // 7. GET /api/v1/products/{id}
        String productId = "40000000-0000-0000-0000-000000000001";
        mockMvc.perform(get("/api/v1/products/" + productId)
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("PayFlow Core API"));

        // 8. GET /api/v1/products/{id}/architecture
        mockMvc.perform(get("/api/v1/products/" + productId + "/architecture")
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.productName").value("PayFlow Core API"))
                .andExpect(jsonPath("$.components.length()").value(8))
                .andExpect(jsonPath("$.relationships.length()").value(7));

        // 9. GET /api/v1/teams/{id}
        String teamId = "10000000-0000-0000-0000-000000000001";
        mockMvc.perform(get("/api/v1/teams/" + teamId)
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("Payments Infrastructure Team"));
    }
}

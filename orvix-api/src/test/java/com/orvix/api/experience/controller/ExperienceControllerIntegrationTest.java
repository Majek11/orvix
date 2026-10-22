package com.orvix.api.experience.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.experience.dto.SubmitReflectionRequest;
import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.config.JwtService;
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
class ExperienceControllerIntegrationTest {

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
    private JwtService jwtService;

    private String token;
    private UUID experienceId;

    @BeforeEach
    void setUp() {
        experienceRepository.deleteAll();
        userRepository.deleteAll();

        User user = new User(UUID.randomUUID(), "test@example.com", "hash", null, null, true, com.orvix.api.identity.entity.Role.ENGINEER, LocalDateTime.now());
        userRepository.save(user);
        token = "Bearer " + jwtService.generateToken(user);

        Experience exp = new Experience(UUID.randomUUID(), "Test Scenario", "Test Prompt", LocalDateTime.now());
        experienceRepository.save(exp);
        experienceId = exp.getId();
    }

    @Test
    void shouldGetExperiences() throws Exception {
        mockMvc.perform(get("/api/v1/experiences")
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].title").value("Test Scenario"))
                .andExpect(jsonPath("$[0].completed").value(false));
    }

    @Test
    void shouldGetExperienceDetails() throws Exception {
        mockMvc.perform(get("/api/v1/experiences/" + experienceId)
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Test Scenario"))
                .andExpect(jsonPath("$.prompt").value("Test Prompt"))
                .andExpect(jsonPath("$.completed").value(false));
    }

    @Test
    void shouldSubmitReflection() throws Exception {
        SubmitReflectionRequest request = new SubmitReflectionRequest("My Reflection");

        mockMvc.perform(post("/api/v1/experiences/" + experienceId + "/submissions")
                .header("Authorization", token)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());

        // Verify it is now completed
        mockMvc.perform(get("/api/v1/experiences/" + experienceId)
                .header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.completed").value(true))
                .andExpect(jsonPath("$.submittedContent").value("My Reflection"));
    }
}

package com.orvix.api.mentor.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentor.dto.CreateMentorSessionRequest;
import com.orvix.api.mentor.entity.MentorMode;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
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

/** With no model configured the mentor says so (503) and creates nothing. */
@SpringBootTest(properties = "orvix.mentor.provider=none")
@AutoConfigureMockMvc
@Testcontainers
class MentorUnavailableIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private UserRepository userRepository;
    @Autowired private EngineerAssignmentRepository assignmentRepository;
    @Autowired private JwtService jwtService;
    @Autowired private ObjectMapper objectMapper;

    @Test
    void saysTheMentorIsOffAndCreatesNothing() throws Exception {
        User engineer = userRepository.save(new User(UUID.randomUUID(), "off@example.com", "hash", null, null, true,
                Role.ENGINEER, LocalDateTime.now()));
        String token = "Bearer " + jwtService.generateToken(engineer);
        mockMvc.perform(post("/api/v1/journey/companies/00000000-0000-0000-0000-000000000001/enroll")
                        .header("Authorization", token))
                .andExpect(status().isCreated());
        UUID assignmentId = assignmentRepository.findActiveByUserId(engineer.getId()).orElseThrow().getWorkAssignmentId();

        mockMvc.perform(post("/api/v1/mentor/sessions").header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateMentorSessionRequest(assignmentId, MentorMode.BEFORE_WORK))))
                .andExpect(status().isServiceUnavailable())
                .andExpect(jsonPath("$.message").value("The AI mentor isn't switched on yet."));
        mockMvc.perform(get("/api/v1/mentor/sessions/assignment/" + assignmentId).header("Authorization", token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
        mockMvc.perform(get("/api/v1/mentor/quota").header("Authorization", token))
                .andExpect(jsonPath("$.available").value(false));
    }
}

package com.orvix.api.mentor.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentor.dto.CreateMentorSessionRequest;
import com.orvix.api.mentor.dto.MentorMessageRequest;
import com.orvix.api.mentor.entity.MentorMode;
import com.orvix.api.mentor.repository.MentorMessageRepository;
import com.orvix.api.mentor.repository.MentorSessionRepository;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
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
class MentorControllerIntegrationTest {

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
    private MentorSessionRepository mentorSessionRepository;

    @Autowired
    private MentorMessageRepository mentorMessageRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ObjectMapper objectMapper;

    private User engineerA;
    private User engineerB;
    private String tokenA;
    private String tokenB;
    private final UUID payflowAssignmentId = UUID.fromString("30000000-0000-0000-0000-000000000001");

    @BeforeEach
    void setUp() {
        mentorMessageRepository.deleteAll();
        mentorSessionRepository.deleteAll();
        assignmentRepository.deleteAll();
        enrollmentRepository.deleteAll();
        userRepository.deleteAll();

        engineerA = new User(UUID.randomUUID(), "engineer_mentor_a@example.com", "hash", null, null, true, Role.ENGINEER, LocalDateTime.now());
        engineerB = new User(UUID.randomUUID(), "engineer_mentor_b@example.com", "hash", null, null, true, Role.ENGINEER, LocalDateTime.now());
        userRepository.save(engineerA);
        userRepository.save(engineerB);

        tokenA = "Bearer " + jwtService.generateToken(engineerA);
        tokenB = "Bearer " + jwtService.generateToken(engineerB);
    }

    @Test
    void mentorSessionLifecycleAndSocraticFlow() throws Exception {
        // Enroll engineer A in PayFlow
        String payflowId = "00000000-0000-0000-0000-000000000001";
        mockMvc.perform(post("/api/v1/journey/companies/" + payflowId + "/enroll")
                .header("Authorization", tokenA))
                .andExpect(status().isCreated());

        UUID activeAssignmentId = assignmentRepository.findByUserId(engineerA.getId()).orElseThrow().getWorkAssignmentId();

        // 1. Create BEFORE_WORK Mentor Session
        CreateMentorSessionRequest sessionReq = new CreateMentorSessionRequest(activeAssignmentId, MentorMode.BEFORE_WORK);
        String sessionResult = mockMvc.perform(post("/api/v1/mentor/sessions")
                .header("Authorization", tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(sessionReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.mode").value("BEFORE_WORK"))
                .andExpect(jsonPath("$.messages.length()").value(1))
                .andExpect(jsonPath("$.messages[0].responseType").value("QUESTION"))
                .andReturn().getResponse().getContentAsString();

        String sessionIdStr = objectMapper.readTree(sessionResult).get("id").asText();

        // 2. Engineer sends a message asking about retries
        MentorMessageRequest msgReq = new MentorMessageRequest("How should I handle payment provider retries?");
        mockMvc.perform(post("/api/v1/mentor/sessions/" + sessionIdStr + "/messages")
                .header("Authorization", tokenA)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(msgReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.messages.length()").value(3)) // Initial + User + Mentor
                .andExpect(jsonPath("$.messages[2].responseType").value("QUESTION"))
                .andExpect(jsonPath("$.messages[2].content").value(org.hamcrest.Matchers.containsString("failures")));

        // 3. Progressive Hint Progression (Level 1 -> Level 2)
        mockMvc.perform(post("/api/v1/mentor/sessions/" + sessionIdStr + "/hints")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hintLevel").value(1))
                .andExpect(jsonPath("$.hintMessage.responseType").value("HINT"))
                .andExpect(jsonPath("$.hintMessage.content").value(org.hamcrest.Matchers.containsString("times out")));

        mockMvc.perform(post("/api/v1/mentor/sessions/" + sessionIdStr + "/hints")
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.hintLevel").value(2))
                .andExpect(jsonPath("$.hintMessage.responseType").value("HINT"));

        // 4. Retrieve Session by ID
        mockMvc.perform(get("/api/v1/mentor/sessions/" + sessionIdStr)
                .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(sessionIdStr))
                .andExpect(jsonPath("$.currentHintLevel").value(2));

        // 5. Unauthorized Access Check: Engineer B attempts to view Engineer A's session
        mockMvc.perform(get("/api/v1/mentor/sessions/" + sessionIdStr)
                .header("Authorization", tokenB))
                .andExpect(status().is4xxClientError());
    }
}

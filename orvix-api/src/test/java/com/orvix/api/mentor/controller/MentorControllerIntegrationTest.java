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

import static org.junit.jupiter.api.Assertions.assertEquals;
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

        UUID activeAssignmentId = assignmentRepository.findActiveByUserId(engineerA.getId()).orElseThrow().getWorkAssignmentId();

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

    @Test
    void hintsStopAtThreeAndUsageIsRecorded() throws Exception {
        UUID assignmentId = enrollAndGetAssignment(tokenA, engineerA);
        String sessionId = openSession(tokenA, assignmentId, MentorMode.DURING_WORK);

        for (int level = 1; level <= 3; level++) {
            mockMvc.perform(post("/api/v1/mentor/sessions/" + sessionId + "/hints").header("Authorization", tokenA))
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.hintLevel").value(level));
        }
        mockMvc.perform(post("/api/v1/mentor/sessions/" + sessionId + "/hints").header("Authorization", tokenA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("all 3 hints")));

        // Session opening + 3 hints = 4 replies this month.
        mockMvc.perform(get("/api/v1/mentor/quota").header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.available").value(true))
                .andExpect(jsonPath("$.used").value(4))
                .andExpect(jsonPath("$.limit").value(150));
        mockMvc.perform(get("/api/v1/mentor/quota").header("Authorization", tokenB))
                .andExpect(jsonPath("$.used").value(0));
    }

    @Test
    void incidentMentorAnswersOnlyTheIncidentOwner() throws Exception {
        String incident = mockMvc.perform(post("/api/v1/incidents/start/80000000-0000-0000-0000-000000000001")
                        .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        String incidentId = objectMapper.readTree(incident).get("id").asText();
        String body = """
                {"prompt":"Where should I look first?","history":[{"role":"user","text":"Hi"},{"role":"mentor","text":"Hello."}]}""";

        mockMvc.perform(post("/api/v1/mentor/incidents/" + incidentId + "/ask")
                        .header("Authorization", tokenA).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.response").isNotEmpty())
                .andExpect(jsonPath("$.responseType").exists());

        mockMvc.perform(post("/api/v1/mentor/incidents/" + incidentId + "/ask")
                        .header("Authorization", tokenB).contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isForbidden());
    }

    @Test
    void rejectsEmptyAndOversizedMessages() throws Exception {
        UUID assignmentId = enrollAndGetAssignment(tokenA, engineerA);
        String sessionId = openSession(tokenA, assignmentId, MentorMode.BEFORE_WORK);
        for (String content : new String[]{" ", "x".repeat(4001)}) {
            mockMvc.perform(post("/api/v1/mentor/sessions/" + sessionId + "/messages")
                            .header("Authorization", tokenA).contentType(MediaType.APPLICATION_JSON)
                            .content(objectMapper.writeValueAsString(new MentorMessageRequest(content))))
                    .andExpect(status().isBadRequest());
        }
    }

    @Test
    void workspaceCanOpenTheMentorWithTheEngineersOwnAssignmentId() throws Exception {
        UUID workAssignmentId = enrollAndGetAssignment(tokenA, engineerA);
        UUID engineerAssignmentId = assignmentRepository.findActiveByUserId(engineerA.getId()).orElseThrow().getId();

        String viaWorkspace = openSession(tokenA, engineerAssignmentId, MentorMode.BEFORE_WORK);
        assertEquals(viaWorkspace, openSession(tokenA, workAssignmentId, MentorMode.BEFORE_WORK));

        // Another engineer's assignment id is not resolved for them.
        mockMvc.perform(post("/api/v1/mentor/sessions").header("Authorization", tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateMentorSessionRequest(engineerAssignmentId, MentorMode.BEFORE_WORK))))
                .andExpect(status().isNotFound());

        // Nor is a ticket they were never given (a draft, another company's, a Pro-only one): no mentor
        // session about it, and its sessions list is refused the same way.
        mockMvc.perform(post("/api/v1/mentor/sessions").header("Authorization", tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateMentorSessionRequest(workAssignmentId, MentorMode.BEFORE_WORK))))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/mentor/sessions/assignment/" + workAssignmentId).header("Authorization", tokenB))
                .andExpect(status().isNotFound());
    }

    private UUID enrollAndGetAssignment(String token, User user) throws Exception {
        mockMvc.perform(post("/api/v1/journey/companies/00000000-0000-0000-0000-000000000001/enroll")
                        .header("Authorization", token))
                .andExpect(status().isCreated());
        return assignmentRepository.findActiveByUserId(user.getId()).orElseThrow().getWorkAssignmentId();
    }

    private String openSession(String token, UUID assignmentId, MentorMode mode) throws Exception {
        String result = mockMvc.perform(post("/api/v1/mentor/sessions")
                        .header("Authorization", token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new CreateMentorSessionRequest(assignmentId, mode))))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(result).get("id").asText();
    }
}

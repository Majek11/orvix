package com.orvix.api.incident.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.incident.dto.*;
import com.orvix.api.incident.entity.HypothesisStatus;
import com.orvix.api.incident.repository.*;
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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class IncidentControllerIntegrationTest {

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
    private IncidentRepository incidentRepository;

    @Autowired
    private IncidentHypothesisRepository hypothesisRepository;

    @Autowired
    private IncidentNoteRepository noteRepository;

    @Autowired
    private IncidentPostmortemRepository postmortemRepository;

    @Autowired
    private JwtService jwtService;

    @Autowired
    private ObjectMapper objectMapper;

    private User engineerA;
    private User engineerB;
    private String tokenA;
    private String tokenB;
    private final UUID payflowScenarioId = UUID.fromString("80000000-0000-0000-0000-000000000001");

    @BeforeEach
    void setUp() {
        postmortemRepository.deleteAll();
        noteRepository.deleteAll();
        hypothesisRepository.deleteAll();
        incidentRepository.deleteAll();
        userRepository.deleteAll();

        engineerA = new User(UUID.randomUUID(), "engineer_inc_a@example.com", "hash", null, null, true, Role.ENGINEER, LocalDateTime.now());
        engineerB = new User(UUID.randomUUID(), "engineer_inc_b@example.com", "hash", null, null, true, Role.ENGINEER, LocalDateTime.now());
        userRepository.save(engineerA);
        userRepository.save(engineerB);

        tokenA = "Bearer " + jwtService.generateToken(engineerA);
        tokenB = "Bearer " + jwtService.generateToken(engineerB);
    }

    @Test
    void completeProductionIncidentLifecycleAndInvestigation() throws Exception {
        // 1. Discover available incident scenarios
        mockMvc.perform(get("/api/v1/incidents/scenarios")
                        .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(org.hamcrest.Matchers.greaterThanOrEqualTo(3)));

        // 2. Start Incident for PayFlow Scenario
        String startResponse = mockMvc.perform(post("/api/v1/incidents/start/" + payflowScenarioId)
                        .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.severity").value("SEV_2"))
                .andExpect(jsonPath("$.status").value("CREATED"))
                .andReturn().getResponse().getContentAsString();

        String incidentIdStr = objectMapper.readTree(startResponse).get("id").asText();

        // 3. Fetch Incident Details (Transitions to INVESTIGATING)
        mockMvc.perform(get("/api/v1/incidents/" + incidentIdStr)
                        .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(incidentIdStr))
                .andExpect(jsonPath("$.status").value("INVESTIGATING"))
                .andExpect(jsonPath("$.symptoms").value(org.hamcrest.Matchers.containsString("spiked to 14.2%")));

        // 4. Retrieve Observability Evidence (Metrics & Logs)
        mockMvc.perform(get("/api/v1/incidents/" + incidentIdStr + "/evidence?type=METRICS")
                        .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].evidenceType").value("METRICS"))
                .andExpect(jsonPath("$[0].content").value(org.hamcrest.Matchers.containsString("12,430 req/min")));

        mockMvc.perform(get("/api/v1/incidents/" + incidentIdStr + "/evidence?type=LOGS")
                        .header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].evidenceType").value("LOGS"))
                .andExpect(jsonPath("$[0].content").value(org.hamcrest.Matchers.containsString("SocketTimeoutException")));

        // 5. Create and Validate Hypothesis
        CreateHypothesisRequest hypReq = new CreateHypothesisRequest(
                "Stripe API timeout in release v2.4.1 is holding open Tomcat threads.",
                "LOGS: SocketTimeoutException in StripeClient.java:94"
        );

        String hypResponse = mockMvc.perform(post("/api/v1/incidents/" + incidentIdStr + "/hypotheses")
                        .header("Authorization", tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(hypReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.status").value("PROPOSED"))
                .andReturn().getResponse().getContentAsString();

        String hypothesisIdStr = objectMapper.readTree(hypResponse).get("id").asText();

        // Update Hypothesis to VALIDATED
        UpdateHypothesisStatusRequest statusReq = new UpdateHypothesisStatusRequest(HypothesisStatus.VALIDATED);
        mockMvc.perform(patch("/api/v1/incidents/hypotheses/" + hypothesisIdStr)
                        .header("Authorization", tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(statusReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("VALIDATED"));

        // 6. Record Investigation Note
        CreateNoteRequest noteReq = new CreateNoteRequest("Confirmed thread pool exhaustion via deployment diff and logs.", "Lead On-Call");
        mockMvc.perform(post("/api/v1/incidents/" + incidentIdStr + "/notes")
                        .header("Authorization", tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(noteReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content").value(org.hamcrest.Matchers.containsString("thread pool exhaustion")));

        // 7. Propose Mitigation
        ProposeMitigationRequest mitReq = new ProposeMitigationRequest(
                "Release v2.4.1 added a synchronous provider ping without timeout settings.",
                "Rollback release v2.4.1 to restore payment service worker thread availability."
        );

        mockMvc.perform(post("/api/v1/incidents/" + incidentIdStr + "/mitigate")
                        .header("Authorization", tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(mitReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("MITIGATING"))
                .andExpect(jsonPath("$.chosenMitigation").value(org.hamcrest.Matchers.containsString("Rollback release v2.4.1")));

        // 8. Resolve Incident
        ResolveIncidentRequest resReq = new ResolveIncidentRequest("Rollback deployed successfully. Error rate returned to 0.04%.");
        mockMvc.perform(post("/api/v1/incidents/" + incidentIdStr + "/resolve")
                        .header("Authorization", tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(resReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("RESOLVED"))
                .andExpect(jsonPath("$.resolvedAt").exists());

        // 9. Submit Postmortem
        SubmitPostmortemRequest pmReq = new SubmitPostmortemRequest(
                "Payment API elevated error rate outage",
                "14.2% of merchant checkouts failed for 20 minutes",
                "14:03 Deployed v2.4.1 -> 14:07 Error spike -> 14:20 Rollback completed",
                "Synchronous Stripe client ping lacked socket timeout settings",
                "Rollback v2.4.1 to restore baseline",
                "Implement socket timeout parameters & exponential backoff in StripeClient.java"
        );

        mockMvc.perform(post("/api/v1/incidents/" + incidentIdStr + "/postmortem")
                        .header("Authorization", tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(pmReq)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("POSTMORTEM"))
                .andExpect(jsonPath("$.postmortem.summary").value("Payment API elevated error rate outage"))
                .andExpect(jsonPath("$.permanentFixAssignmentId").exists());

        // 10. Authorization check: Engineer B cannot access Engineer A's incident
        mockMvc.perform(get("/api/v1/incidents/" + incidentIdStr)
                        .header("Authorization", tokenB))
                .andExpect(status().isForbidden());
    }
}

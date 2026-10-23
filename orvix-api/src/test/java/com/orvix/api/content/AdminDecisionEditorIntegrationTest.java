package com.orvix.api.content;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class AdminDecisionEditorIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired JwtService jwtService;
    @Autowired JdbcTemplate jdbc;

    private User admin;
    private User engineerA;
    private User engineerB;
    private final String run = UUID.randomUUID().toString().substring(0, 8);

    @BeforeEach
    void setUp() {
        admin = user("admin", Role.ADMIN);
        engineerA = user("eng-a", Role.ENGINEER);
        engineerB = user("eng-b", Role.ENGINEER);
    }

    @Test
    void onlyAdministratorsCanEditDecisions() throws Exception {
        as(engineerA, get("/api/v1/admin/content/decisions")).andExpect(status().isForbidden());
        as(engineerA, post("/api/v1/admin/content/decisions").content(json(decision("x", true)))).andExpect(status().isForbidden());
        as(admin, get("/api/v1/admin/content/decisions/options"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.categories").value(hasItem("TRADE_OFF")))
                .andExpect(jsonPath("$.difficulties").value(hasItem("PRINCIPAL")));
        // Seeded options JSON is read back as structured options.
        String seeded = jdbc.queryForObject("SELECT id::text FROM decision_scenarios WHERE title = 'Scaling Transaction Processing'", String.class);
        as(admin, get("/api/v1/admin/content/decisions/" + seeded))
                .andExpect(jsonPath("$.options[0].id").value("vertical"))
                .andExpect(jsonPath("$.options.length()").value(4));
    }

    @Test
    void decisionsAreHiddenUntilPublishedAndArchivingKeepsEngineersAdrs() throws Exception {
        String title = "Event bus or direct calls " + run;
        String id = objectMapper.readTree(as(admin, post("/api/v1/admin/content/decisions").content(json(decision(title, false))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.publication").value("DRAFT"))
                .andReturn().getResponse().getContentAsString()).get("id").asText();

        as(engineerA, get("/api/v1/decisions/scenarios")).andExpect(jsonPath("$[*].title", not(hasItem(title))));
        as(engineerA, get("/api/v1/decisions/scenarios/" + id)).andExpect(status().is4xxClientError());

        as(admin, post("/api/v1/admin/content/decisions/" + id + "/publication").content("{\"publication\":\"PUBLISHED\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("the problem")));

        as(admin, put("/api/v1/admin/content/decisions/" + id).content(json(decision(title, true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.options[0].id").value("event-bus"))
                .andExpect(jsonPath("$.options[1].id").value("event-bus-2")) // duplicate labels get unique ids
                .andExpect(jsonPath("$.industry").value("FINTECH"))
                .andExpect(jsonPath("$.relevantCompetencies").value("SYSTEM_DESIGN,TRADE_OFF_REASONING"))
                .andExpect(jsonPath("$.affectedSystems").value("Payment Service, Ledger"));
        as(admin, post("/api/v1/admin/content/decisions/" + id + "/publication").content("{\"publication\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());

        // Engineers see it, with the options as the JSON their page parses.
        as(engineerA, get("/api/v1/decisions/scenarios")).andExpect(jsonPath("$[*].title", hasItem(title)));
        String options = objectMapper.readTree(as(engineerA, get("/api/v1/decisions/scenarios/" + id))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString()).get("decisionOptions").asText();
        assertThat(objectMapper.readTree(options).get(0).get("label").asText()).isEqualTo("Event bus");
        as(engineerA, post("/api/v1/decisions/scenario/" + id + "/propose").content(adr())).andExpect(status().is2xxSuccessful());

        // Archived: kept for engineers who proposed, closed to newcomers.
        as(admin, post("/api/v1/admin/content/decisions/" + id + "/publication").content("{\"publication\":\"ARCHIVED\"}"))
                .andExpect(status().isOk());
        as(engineerB, get("/api/v1/decisions/scenarios")).andExpect(jsonPath("$[*].title", not(hasItem(title))));
        as(engineerA, get("/api/v1/decisions/scenarios")).andExpect(jsonPath("$[*].title", hasItem(title)));
        as(engineerB, post("/api/v1/decisions/scenario/" + id + "/propose").content(adr()))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This decision scenario is no longer open."));

        as(admin, get("/api/v1/admin/content/decisions/" + id)).andExpect(jsonPath("$.proposals").value(1));
        Integer audited = jdbc.queryForObject(
                "SELECT count(*) FROM audit_logs WHERE target_id = ?::uuid AND target_type = 'DECISION'", Integer.class, id);
        assertThat(audited).isGreaterThanOrEqualTo(4);
    }

    private String adr() throws Exception {
        return json(Map.of("title", "Use an event bus", "context", "Growth", "problem", "Coupling",
                "decision", "Event bus", "rationale", "Decouples teams"));
    }

    private static Map<String, Object> decision(String title, boolean complete) {
        Map<String, Object> b = new LinkedHashMap<>();
        b.put("companyId", null);
        b.put("title", title);
        b.put("category", "TRADE_OFF");
        b.put("difficulty", "SENIOR");
        b.put("industry", "FinTech");
        b.put("businessContext", complete ? "Three teams ship to the same payment flow." : "");
        b.put("engineeringContext", complete ? "Services call each other synchronously." : "");
        b.put("problem", complete ? "A slow ledger now stalls checkout." : "");
        b.put("currentArchitecture", "Checkout -> Payment -> Ledger");
        b.put("constraints", complete ? "No new paid infrastructure this quarter." : "");
        b.put("availableEvidence", "p95 ledger latency: 900ms");
        b.put("options", List.of(Map.of("label", "Event bus", "summary", "Publish events, consume async"),
                Map.of("label", "Event bus", "summary", "Same name, different idea"),
                Map.of("label", "", "summary", "")));
        b.put("affectedSystems", "Payment Service,  Ledger ,");
        b.put("relevantCompetencies", "system design, trade-off reasoning");
        return b;
    }

    private String json(Object body) throws Exception {
        return objectMapper.writeValueAsString(body);
    }

    private User user(String name, Role role) {
        return userRepository.save(new User(UUID.randomUUID(), name + "-" + run + "@orvix.test", "hash",
                name, "Tester", true, role, LocalDateTime.now()));
    }

    private ResultActions as(User u, MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.header("Authorization", "Bearer " + jwtService.generateToken(u))
                .contentType(MediaType.APPLICATION_JSON));
    }
}

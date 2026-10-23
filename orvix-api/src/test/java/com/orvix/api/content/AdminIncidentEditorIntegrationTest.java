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
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class AdminIncidentEditorIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    static final String PAYFLOW = "00000000-0000-0000-0000-000000000001";
    static final String PAYFLOW_PRODUCT = "40000000-0000-0000-0000-000000000001";
    static final String STREAMBOX_PRODUCT = "40000000-0000-0000-0000-000000000002";
    static final String ROOT_CAUSE = "Connection pool capped at 10 after config drift " ;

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
    void onlyAdministratorsCanEditIncidents() throws Exception {
        as(engineerA, get("/api/v1/admin/content/incidents")).andExpect(status().isForbidden());
        as(engineerA, post("/api/v1/admin/content/incidents").content(json(incident("x", true)))).andExpect(status().isForbidden());
        as(admin, get("/api/v1/admin/content/incidents/options"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.companies[?(@.id=='" + PAYFLOW + "')].products[*].id").value(hasItem(PAYFLOW_PRODUCT)))
                .andExpect(jsonPath("$.severities[0]").value("SEV_1"))
                .andExpect(jsonPath("$.evidenceTypes").value(hasItem("LOGS")));
    }

    @Test
    void invalidIncidentsAreRejectedWithAReason() throws Exception {
        Map<String, Object> crossCompany = incident("Cross company " + run, true);
        crossCompany.put("productId", STREAMBOX_PRODUCT);
        as(admin, post("/api/v1/admin/content/incidents").content(json(crossCompany)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The product must belong to the same company."));

        Map<String, Object> twice = incident("Twice " + run, true);
        twice.put("evidence", List.of(evidence("LOGS", "App logs", "ERROR timeout"), evidence("LOGS", "More logs", "ERROR again")));
        as(admin, post("/api/v1/admin/content/incidents").content(json(twice)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("Logs is listed twice")));
    }

    @Test
    void incidentsAreHiddenUntilPublishedAndTheRootCauseNeverReachesEngineers() throws Exception {
        String title = "Checkout 502s at peak " + run;
        String id = objectMapper.readTree(as(admin, post("/api/v1/admin/content/incidents").content(json(incident(title, false))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.publication").value("DRAFT"))
                .andReturn().getResponse().getContentAsString()).get("id").asText();

        as(engineerA, get("/api/v1/incidents/scenarios")).andExpect(jsonPath("$[*].title", not(hasItem(title))));
        as(engineerA, post("/api/v1/incidents/start/" + id)).andExpect(status().is4xxClientError());

        as(admin, post("/api/v1/admin/content/incidents/" + id + "/publication").content("{\"publication\":\"PUBLISHED\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("the actual root cause")))
                .andExpect(jsonPath("$.message").value(containsString("at least one piece of evidence")));

        as(admin, put("/api/v1/admin/content/incidents/" + id).content(json(incident(title, true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.evidence.length()").value(2))
                .andExpect(jsonPath("$.evidence[1].evidenceType").value("LOGS"));
        as(admin, post("/api/v1/admin/content/incidents/" + id + "/publication").content("{\"publication\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());

        // Engineers see and start it, with its evidence; the answer key stays hidden.
        as(engineerA, get("/api/v1/incidents/scenarios"))
                .andExpect(jsonPath("$[*].title", hasItem(title)))
                .andExpect(content().string(not(containsString(ROOT_CAUSE))));
        String started = as(engineerA, post("/api/v1/incidents/start/" + id))
                .andExpect(status().isOk())
                .andExpect(content().string(not(containsString(ROOT_CAUSE))))
                .andReturn().getResponse().getContentAsString();
        String incidentId = objectMapper.readTree(started).get("id").asText();
        as(engineerA, get("/api/v1/incidents/" + incidentId + "/evidence"))
                .andExpect(jsonPath("$[0].evidenceType").value("METRICS"))
                .andExpect(jsonPath("$[1].content").value("ERROR pool exhausted\nERROR pool exhausted"));

        // Archived: engineers mid-investigation carry on; nobody new can start it.
        as(admin, post("/api/v1/admin/content/incidents/" + id + "/publication").content("{\"publication\":\"ARCHIVED\"}"))
                .andExpect(status().isOk());
        as(engineerB, get("/api/v1/incidents/scenarios")).andExpect(jsonPath("$[*].title", not(hasItem(title))));
        as(engineerB, post("/api/v1/incidents/start/" + id))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This incident is no longer available."));
        as(engineerA, post("/api/v1/incidents/start/" + id)).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(incidentId));

        as(admin, get("/api/v1/admin/content/incidents/" + id)).andExpect(jsonPath("$.started").value(1));
        Integer audited = jdbc.queryForObject(
                "SELECT count(*) FROM audit_logs WHERE target_id = ?::uuid AND target_type = 'INCIDENT'", Integer.class, id);
        assertThat(audited).isGreaterThanOrEqualTo(4);
    }

    private static Map<String, Object> incident(String title, boolean complete) {
        Map<String, Object> b = new LinkedHashMap<>();
        b.put("companyId", PAYFLOW);
        b.put("productId", PAYFLOW_PRODUCT);
        b.put("title", title);
        b.put("incidentType", "RESOURCE_EXHAUSTION");
        b.put("severity", "SEV_2");
        b.put("symptoms", complete ? "Checkout returns 502 for 30% of requests." : "");
        b.put("impact", complete ? "Customers can't pay during the evening peak." : "");
        b.put("expectedRootCause", complete ? ROOT_CAUSE : "");
        b.put("validMitigation", complete ? "Raise the pool size and restart the payment workers." : "");
        b.put("learningObjectives", complete ? "Read saturation from metrics before guessing." : "");
        b.put("evidence", complete
                ? List.of(evidence("METRICS", "Pool metrics", "active=10/10"), evidence("LOGS", "Payment logs", "ERROR pool exhausted\nERROR pool exhausted"))
                : List.of());
        return b;
    }

    private static Map<String, String> evidence(String type, String title, String content) {
        return Map.of("evidenceType", type, "title", title, "content", content);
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

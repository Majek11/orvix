package com.orvix.api.content;

import com.fasterxml.jackson.databind.JsonNode;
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
class AdminCompanyEditorIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    static final String IMPLEMENTATION = "c0000000-0000-0000-0000-000000000001";

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired JwtService jwtService;
    @Autowired JdbcTemplate jdbc;

    private User admin;
    private User engineer;
    private final String run = UUID.randomUUID().toString().substring(0, 8);

    @BeforeEach
    void setUp() {
        admin = user("admin", Role.ADMIN);
        engineer = user("eng", Role.ENGINEER);
    }

    @Test
    void onlyAdministratorsCanEditCompanies() throws Exception {
        as(engineer, get("/api/v1/admin/content/companies")).andExpect(status().isForbidden());
        as(engineer, post("/api/v1/admin/content/companies").content(json(company("Nope " + run, "#1D4ED8")))).andExpect(status().isForbidden());
        as(admin, get("/api/v1/admin/content/companies"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[?(@.name=='PayFlow')].brandColor").value(hasItem("#1D4ED8")));
        as(admin, get("/api/v1/admin/content/companies/options"))
                .andExpect(jsonPath("$.industries").value(hasItem("Artificial Intelligence")));
    }

    @Test
    void brandingIsValidated() throws Exception {
        as(admin, post("/api/v1/admin/content/companies").content(json(company("Pale " + run, "#FACC15"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("needs at least 4.5:1")));
        as(admin, post("/api/v1/admin/content/companies").content(json(company("PayFlow", "#1D4ED8"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Another company is already called PayFlow."));
        Map<String, Object> wrongIndustry = company("Odd " + run, "#1D4ED8");
        wrongIndustry.put("industry", "Space");
        as(admin, post("/api/v1/admin/content/companies").content(json(wrongIndustry))).andExpect(status().isBadRequest());
    }

    @Test
    void aCompanyIsBuiltAsADraftAndOnlyReachesEngineersOnceItHasATicket() throws Exception {
        String name = "Northlight Grid " + run;
        JsonNode created = body(as(admin, post("/api/v1/admin/content/companies").content(json(company(name, "#0F766E"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.publication").value("DRAFT")));
        String companyId = created.get("id").asText();
        String base = "/api/v1/admin/content";

        as(admin, post(base + "/companies/" + companyId + "/publication").content("{\"publication\":\"PUBLISHED\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(containsString("a team with a sprint")))
                .andExpect(jsonPath("$.message").value(containsString("a product with a repository")));

        String teamId = body(as(admin, post(base + "/companies/" + companyId + "/teams")
                .content(json(Map.of("name", "Grid Platform", "description", "Meter data and billing")))))
                .get("teams").get(0).get("id").asText();
        JsonNode withSprint = body(as(admin, post(base + "/teams/" + teamId + "/sprints").content(json(Map.of(
                "title", "Meter Ingest Sprint 1", "goal", "Ingest readings reliably", "status", "ACTIVE",
                "startDate", "2026-10-20", "endDate", "2026-11-03")))));
        String sprintId = withSprint.get("teams").get(0).get("sprints").get(0).get("id").asText();
        assertThat(withSprint.get("teams").get(0).get("sprints").get(0).get("startDate").asText()).isEqualTo("2026-10-20");
        String productId = body(as(admin, post(base + "/companies/" + companyId + "/products")
                .content(json(Map.of("name", "Grid Meter Cloud", "description", "Smart-meter platform")))))
                .get("products").get(0).get("id").asText();
        as(admin, post(base + "/products/" + productId + "/repositories").content(json(Map.of("name", "meter-ingest", "language", "Elixir"))))
                .andExpect(status().isBadRequest());
        String repoId = body(as(admin, post(base + "/products/" + productId + "/repositories")
                .content(json(Map.of("name", "meter-ingest", "language", "Go 1.23", "framework", "chi")))))
                .get("products").get(0).get("repositories").get(0).get("id").asText();

        as(admin, post(base + "/companies/" + companyId + "/publication").content("{\"publication\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());

        // Published but no tickets yet: engineers aren't offered it.
        as(engineer, get("/api/v1/journey/catalog")).andExpect(jsonPath("$[*].name", not(hasItem(name))));

        // A published ticket makes it available, with its brand.
        String ticketId = body(as(admin, post(base + "/tickets").content(json(ticket(sprintId, repoId))))).get("id").asText();
        as(admin, post(base + "/tickets/" + ticketId + "/publication").content("{\"publication\":\"PUBLISHED\"}")).andExpect(status().isOk());
        as(engineer, get("/api/v1/journey/catalog"))
                .andExpect(jsonPath("$[?(@.name=='" + name + "')].brand.brandColor").value(hasItem("#0F766E")))
                .andExpect(jsonPath("$[?(@.name=='" + name + "')].brand.techStack[0]").value(hasItem("Go")));

        // Structure in use can't be deleted; empty structure can.
        as(admin, delete(base + "/sprints/" + sprintId)).andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(containsString("1 ticket")));
        as(admin, delete(base + "/teams/" + teamId)).andExpect(status().isConflict());
        as(admin, delete(base + "/repositories/" + repoId)).andExpect(status().isConflict());
        String spareSprint = body(as(admin, post(base + "/teams/" + teamId + "/sprints").content(json(Map.of("title", "Spare")))))
                .get("teams").get(0).get("sprints").get(1).get("id").asText();
        as(admin, delete(base + "/sprints/" + spareSprint)).andExpect(status().isOk())
                .andExpect(jsonPath("$.teams[0].sprints.length()").value(1));

        // Archived companies leave the catalog.
        as(admin, post(base + "/companies/" + companyId + "/publication").content("{\"publication\":\"ARCHIVED\"}")).andExpect(status().isOk());
        as(engineer, get("/api/v1/journey/catalog")).andExpect(jsonPath("$[*].name", not(hasItem(name))));

        Integer audited = jdbc.queryForObject(
                "SELECT count(*) FROM audit_logs WHERE target_id = ?::uuid AND target_type = 'COMPANY'", Integer.class, companyId);
        assertThat(audited).isGreaterThanOrEqualTo(8);
    }

    @Test
    void onboardingNeverPlacesEngineersAtDraftCompanies() throws Exception {
        String name = "Hidden Draft " + run;
        Map<String, Object> draft = company(name, "#7C2D12");
        draft.put("industry", "Energy");
        String companyId = body(as(admin, post("/api/v1/admin/content/companies").content(json(draft)))).get("id").asText();

        as(engineer, post("/api/v1/journey/onboarding").content(
                "{\"technologies\":[\"Go\"],\"interests\":[\"APIs\"],\"industries\":[\"Energy\"],\"experienceLevel\":\"Beginner\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.companyName").value(not(name)))
                .andExpect(jsonPath("$.brandColor").exists());
        String enrolled = jdbc.queryForObject("SELECT company_id::text FROM company_enrollments WHERE user_id = ?", String.class, engineer.getId());
        assertThat(enrolled).isNotEqualTo(companyId);
    }

    private static Map<String, Object> company(String name, String color) {
        Map<String, Object> b = new LinkedHashMap<>();
        b.put("name", name);
        b.put("industry", "Energy");
        b.put("description", "Smart-meter software for utilities.");
        b.put("mission", "Make every kilowatt accountable.");
        b.put("tagline", "Meters that never miss a reading.");
        b.put("brandColor", color);
        b.put("headquarters", "Kigali, Rwanda");
        b.put("foundedYear", 2021);
        b.put("employeeCount", "51-200");
        b.put("stage", "Series A");
        b.put("techStack", "Go,  Rust , PostgreSQL,");
        b.put("values", "Readings are sacred\nShip small\n");
        return b;
    }

    private static Map<String, Object> ticket(String sprintId, String repoId) {
        Map<String, Object> b = new LinkedHashMap<>();
        b.put("sprintId", sprintId);
        b.put("repositoryId", repoId);
        b.put("categoryId", IMPLEMENTATION);
        b.put("title", "NLG-1: Deduplicate meter readings " + UUID.randomUUID().toString().substring(0, 6));
        b.put("description", "Readings arrive twice after reconnects.");
        b.put("businessContext", "Customers are billed twice.");
        b.put("engineeringContext", "The ingest worker retries without a key.");
        b.put("requirements", "Deduplicate by meter id and timestamp.");
        b.put("estimatedMinutes", 90);
        b.put("difficulty", "BEGINNER");
        b.put("acceptanceCriteria", List.of("Duplicates are dropped.", "Late readings are kept."));
        b.put("notes", List.of());
        b.put("completionRequirements", List.of(Map.of("requirementType", "PULL_REQUEST", "description", "Open a PR.")));
        return b;
    }

    private JsonNode body(ResultActions result) throws Exception {
        return objectMapper.readTree(result.andReturn().getResponse().getContentAsString());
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

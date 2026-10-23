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
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.hasItem;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class AdminScenarioEditorIntegrationTest {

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
    void onlyAdministratorsCanEditScenarios() throws Exception {
        as(engineerA, get("/api/v1/admin/content/scenarios")).andExpect(status().isForbidden());
        as(engineerA, post("/api/v1/admin/content/scenarios").content(json("x", "y"))).andExpect(status().isForbidden());
        as(admin, get("/api/v1/admin/content/scenarios"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].publication").value("PUBLISHED")); // seeded scenarios stay live
    }

    @Test
    void scenariosAreHiddenUntilPublishedAndArchivingKeepsEngineersWork() throws Exception {
        String title = "Cache stampede at checkout " + run;
        String id = objectMapper.readTree(as(admin, post("/api/v1/admin/content/scenarios").content(json(title, "")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.publication").value("DRAFT"))
                .andReturn().getResponse().getContentAsString()).get("id").asText();

        // A draft is invisible to engineers.
        as(engineerA, get("/api/v1/experiences")).andExpect(jsonPath("$[*].title", not(hasItem(title))));
        as(engineerA, get("/api/v1/experiences/" + id)).andExpect(status().isNotFound());
        as(engineerA, post("/api/v1/experiences/" + id + "/submissions").content("{\"content\":\"x\"}")).andExpect(status().isNotFound());

        // Publishing needs a brief.
        as(admin, post("/api/v1/admin/content/scenarios/" + id + "/publication").content("{\"publication\":\"PUBLISHED\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Before publishing, write the brief engineers will answer."));
        as(admin, put("/api/v1/admin/content/scenarios/" + id).content(json(title, "Checkout p99 went from 200ms to 9s.\nWhat do you do first?")))
                .andExpect(status().isOk());
        as(admin, post("/api/v1/admin/content/scenarios/" + id + "/publication").content("{\"publication\":\"PUBLISHED\"}"))
                .andExpect(status().isOk());

        as(engineerA, get("/api/v1/experiences")).andExpect(jsonPath("$[*].title", hasItem(title)));
        as(engineerA, get("/api/v1/experiences/" + id))
                .andExpect(jsonPath("$.prompt").value("Checkout p99 went from 200ms to 9s.\nWhat do you do first?"));
        as(engineerA, post("/api/v1/experiences/" + id + "/submissions").content("{\"content\":\"Check the cache hit rate.\"}"))
                .andExpect(status().isCreated());

        // A live scenario can't lose its brief.
        as(admin, put("/api/v1/admin/content/scenarios/" + id).content(json(title, " "))).andExpect(status().isBadRequest());

        // Archived: gone for engineers who never answered it, kept for those who did; no new answers.
        as(admin, post("/api/v1/admin/content/scenarios/" + id + "/publication").content("{\"publication\":\"ARCHIVED\"}"))
                .andExpect(status().isOk());
        as(engineerB, get("/api/v1/experiences")).andExpect(jsonPath("$[*].title", not(hasItem(title))));
        as(engineerA, get("/api/v1/experiences")).andExpect(jsonPath("$[?(@.title=='" + title + "')].completed").value(hasItem(true)));
        as(engineerA, get("/api/v1/experiences/" + id)).andExpect(status().isOk());
        as(engineerB, post("/api/v1/experiences/" + id + "/submissions").content("{\"content\":\"late\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value("This scenario is no longer open for submissions."));

        as(admin, get("/api/v1/admin/content/scenarios/" + id)).andExpect(jsonPath("$.submissions").value(1));
        Integer audited = jdbc.queryForObject(
                "SELECT count(*) FROM audit_logs WHERE target_id = ?::uuid AND target_type = 'SCENARIO'", Integer.class, id);
        assertThat(audited).isGreaterThanOrEqualTo(4); // created, edited, published, archived
    }

    private String json(String title, String prompt) throws Exception {
        return objectMapper.writeValueAsString(Map.of("title", title, "prompt", prompt));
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

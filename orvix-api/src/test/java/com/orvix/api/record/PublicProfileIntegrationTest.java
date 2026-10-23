package com.orvix.api.record;

import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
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
import java.util.UUID;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class PublicProfileIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired MockMvc mockMvc;
    @Autowired UserRepository userRepository;
    @Autowired JwtService jwtService;
    @Autowired JdbcTemplate jdbc;

    @Test
    void anOptInRecordShowsOnlyVerifiedWorkAndNothingPrivate() throws Exception {
        User ada = user("Ada", "Obi");
        as(ada, post("/api/v1/journey/onboarding").content(
                "{\"technologies\":[\"Java\"],\"interests\":[\"Payments\"],\"industries\":[\"FinTech\"],\"experienceLevel\":\"Beginner\"}"))
                .andExpect(status().isCreated());

        // Off by default, with a suggested handle; a hidden record looks exactly like a missing one.
        as(ada, get("/api/v1/engineer/public-profile"))
                .andExpect(jsonPath("$.enabled").value(false))
                .andExpect(jsonPath("$.handle").value("ada-obi"));
        mockMvc.perform(get("/api/v1/public/engineers/ada-obi")).andExpect(status().isNotFound());
        mockMvc.perform(get("/api/v1/public/engineers/nobody-here")).andExpect(status().isNotFound());

        as(ada, put("/api/v1/engineer/public-profile").content("{\"handle\":\"A!\",\"enabled\":true}")).andExpect(status().isBadRequest());
        as(ada, put("/api/v1/engineer/public-profile").content("{\"handle\":\"admin\",\"enabled\":true}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("That handle is reserved. Choose another."));
        as(ada, put("/api/v1/engineer/public-profile").content(
                "{\"handle\":\"Ada-Obi\",\"enabled\":true,\"headline\":\"Backend engineer, payments\",\"bio\":\"I like idempotency.\",\"showGithub\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.handle").value("ada-obi"))
                .andExpect(jsonPath("$.enabled").value(true));

        // Verified work: a finished ticket with a pull request and review, a resolved incident, an accepted decision.
        UUID assignment = jdbc.queryForObject("SELECT id FROM engineer_assignments WHERE user_id = ?", UUID.class, ada.getId());
        UUID conn = UUID.randomUUID(), repo = UUID.randomUUID(), link = UUID.randomUUID();
        jdbc.update("INSERT INTO github_connections (id, user_id, github_user_id, github_username, access_token) VALUES (?, ?, 501, 'adaobi', 'x')", conn, ada.getId());
        jdbc.update("INSERT INTO github_repositories (id, connection_id, github_repo_id, name, full_name, owner, html_url) VALUES (?, ?, 502, 'r', 'adaobi/r', 'adaobi', 'https://github.com/adaobi/r')", repo, conn);
        jdbc.update("INSERT INTO work_repository_links (id, assignment_id, github_repository_id, work_state, recommended_branch) VALUES (?, ?, ?, 'APPROVED', 'feature/x')", link, assignment, repo);
        jdbc.update("""
                INSERT INTO github_pull_requests (id, work_repository_link_id, github_pr_id, pr_number, title, html_url, source_branch, target_branch, author_username)
                VALUES (?, ?, 9, 7, 'Idempotency', 'https://github.com/adaobi/r/pull/7', 'feature/x', 'main', 'adaobi')""", UUID.randomUUID(), link);
        jdbc.update("INSERT INTO engineering_reviews (id, work_repository_link_id, reviewer_name, decision, overall_assessment, strengths) VALUES (?, ?, 'Sam', 'APPROVED', 'Solid.', 'Clear keys and good tests.')",
                UUID.randomUUID(), link);
        String scenario = jdbc.queryForObject("SELECT id::text FROM incident_scenarios WHERE publication = 'PUBLISHED' ORDER BY title LIMIT 1", String.class);
        as(ada, post("/api/v1/incidents/start/" + scenario)).andExpect(status().isOk());
        jdbc.update("UPDATE incidents SET status = 'RESOLVED', resolved_at = now() WHERE user_id = ?", ada.getId());
        String decisionScenario = jdbc.queryForObject("SELECT id::text FROM decision_scenarios WHERE publication = 'PUBLISHED' ORDER BY title LIMIT 1", String.class);
        as(ada, post("/api/v1/decisions/scenario/" + decisionScenario + "/propose").content(
                "{\"title\":\"Queue settlements\",\"context\":\"c\",\"problem\":\"p\",\"decision\":\"d\",\"rationale\":\"r\"}")).andExpect(status().is2xxSuccessful());
        jdbc.update("UPDATE architecture_decisions SET status = 'ACCEPTED' WHERE user_id = ?", ada.getId());

        mockMvc.perform(get("/api/v1/public/engineers/ADA-OBI"))   // no sign-in; handles are case-insensitive
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.displayName").value("Ada Obi"))
                .andExpect(jsonPath("$.headline").value("Backend engineer, payments"))
                .andExpect(jsonPath("$.company.name").value("PayFlow"))
                .andExpect(jsonPath("$.company.brandColor").value("#1D4ED8"))
                .andExpect(jsonPath("$.stats.ticketsFinished").value(1))
                .andExpect(jsonPath("$.stats.incidentsResolved").value(1))
                .andExpect(jsonPath("$.stats.decisionsAccepted").value(1))
                .andExpect(jsonPath("$.tickets[0].pullRequestUrl").value("https://github.com/adaobi/r/pull/7"))
                .andExpect(jsonPath("$.tickets[0].verdict").value("APPROVED"))
                .andExpect(jsonPath("$.tickets[0].reviewerNote").value("Clear keys and good tests."))
                .andExpect(jsonPath("$.decisions[0].title").value("Queue settlements"))
                .andExpect(jsonPath("$.githubUrl").doesNotExist())          // not shown unless she chooses to
                .andExpect(content().string(not(containsString(ada.getEmail()))));

        as(ada, put("/api/v1/engineer/public-profile").content("{\"handle\":\"ada-obi\",\"enabled\":true,\"showGithub\":true}")).andExpect(status().isOk());
        mockMvc.perform(get("/api/v1/public/engineers/ada-obi")).andExpect(jsonPath("$.githubUrl").value("https://github.com/adaobi"));

        // Handles are unique.
        User other = user("Ada", "Obi");
        as(other, put("/api/v1/engineer/public-profile").content("{\"handle\":\"ada-obi\",\"enabled\":true}"))
                .andExpect(status().isConflict());
        as(other, get("/api/v1/engineer/public-profile")).andExpect(jsonPath("$.handle").value("ada-obi-2"));

        // Switching it off, or a suspended account, takes the page down.
        jdbc.update("UPDATE users SET suspended_at = now() WHERE id = ?", ada.getId());
        mockMvc.perform(get("/api/v1/public/engineers/ada-obi")).andExpect(status().isNotFound());
    }

    private User user(String first, String last) {
        return userRepository.save(new User(UUID.randomUUID(), "pub-" + UUID.randomUUID() + "@orvix.test", "hash",
                first, last, true, Role.ENGINEER, LocalDateTime.now()));
    }

    private ResultActions as(User u, MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.header("Authorization", "Bearer " + jwtService.generateToken(u))
                .contentType(MediaType.APPLICATION_JSON));
    }
}

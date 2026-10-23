package com.orvix.api.admin;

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

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class AdminFunnelIntegrationTest {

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
    void countsEachStageEngineersReachedAndWhichTicketsLoseThem() throws Exception {
        User admin = user(Role.ADMIN, true);
        user(Role.ENGINEER, false);                       // signed up, never verified
        user(Role.ENGINEER, true);                        // verified, never onboarded
        User onboarded = user(Role.ENGINEER, true);       // onboarded, stalled on the first ticket
        User finisher = user(Role.ENGINEER, true);        // all the way to a second ticket
        onboard(onboarded);
        onboard(finisher);

        // The stalled engineer started over a week ago and never opened a pull request.
        jdbc.update("UPDATE engineer_assignments SET assigned_at = now() - interval '9 days' WHERE user_id = ?", onboarded.getId());

        // The finisher links a repository, opens a pull request, gets reviewed, is approved, then moves on.
        UUID assignment = jdbc.queryForObject("SELECT id FROM engineer_assignments WHERE user_id = ? AND status = 'ACTIVE'", UUID.class, finisher.getId());
        UUID connection = UUID.randomUUID(), repo = UUID.randomUUID(), link = UUID.randomUUID(), pr = UUID.randomUUID();
        jdbc.update("INSERT INTO github_connections (id, user_id, github_user_id, github_username, access_token) VALUES (?, ?, 77, 'fin', 'x')", connection, finisher.getId());
        jdbc.update("INSERT INTO github_repositories (id, connection_id, github_repo_id, name, full_name, owner, html_url) VALUES (?, ?, 78, 'r', 'fin/r', 'fin', 'https://github.com/fin/r')", repo, connection);
        jdbc.update("INSERT INTO work_repository_links (id, assignment_id, github_repository_id, work_state, recommended_branch) VALUES (?, ?, ?, 'APPROVED', 'feature/x')", link, assignment, repo);
        jdbc.update("""
                INSERT INTO github_pull_requests (id, work_repository_link_id, github_pr_id, pr_number, title, html_url, source_branch, target_branch, author_username)
                VALUES (?, ?, 1, 1, 'Fix', 'https://github.com/fin/r/pull/1', 'feature/x', 'main', 'fin')""", pr, link);
        jdbc.update("INSERT INTO engineering_reviews (id, work_repository_link_id, reviewer_name, decision, overall_assessment) VALUES (?, ?, 'Sam', 'APPROVED', 'Good.')",
                UUID.randomUUID(), link);
        as(finisher, post("/api/v1/journey/workspace/next")).andExpect(status().isOk());

        as(user(Role.ENGINEER, true), get("/api/v1/admin/funnel")).andExpect(status().isForbidden());

        as(admin, get("/api/v1/admin/funnel?days=30"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.days").value(30))
                .andExpect(jsonPath("$.stages[0].key").value("SIGNED_UP"))
                .andExpect(jsonPath("$.stages[0].count").value(5))   // includes the engineer created for the 403 check
                .andExpect(jsonPath("$.stages[1].count").value(4))
                .andExpect(jsonPath("$.stages[2].count").value(2))
                .andExpect(jsonPath("$.stages[3].count").value(1))
                .andExpect(jsonPath("$.stages[4].count").value(1))
                .andExpect(jsonPath("$.stages[5].count").value(1))
                .andExpect(jsonPath("$.stages[6].count").value(1))
                .andExpect(jsonPath("$.stages[7].key").value("SECOND_TICKET"))
                .andExpect(jsonPath("$.stages[7].count").value(1))
                // Both engineers started PayFlow's first ticket: one finished, one stalled.
                .andExpect(jsonPath("$.tickets[0].started").value(2))
                .andExpect(jsonPath("$.tickets[0].withPullRequest").value(1))
                .andExpect(jsonPath("$.tickets[0].finished").value(1))
                .andExpect(jsonPath("$.tickets[0].stalled").value(1));

        // Accounts outside the window are left out.
        jdbc.update("UPDATE users SET created_at = now() - interval '60 days' WHERE role = 'ENGINEER'");
        as(admin, get("/api/v1/admin/funnel?days=30")).andExpect(jsonPath("$.stages[0].count").value(0));
        as(admin, get("/api/v1/admin/funnel?days=0")).andExpect(jsonPath("$.stages[0].count").value(5));
    }

    private void onboard(User u) throws Exception {
        as(u, post("/api/v1/journey/onboarding").content(
                "{\"technologies\":[\"Java\"],\"interests\":[\"Payments\"],\"industries\":[\"FinTech\"],\"experienceLevel\":\"Beginner\"}"))
                .andExpect(status().isCreated());
    }

    private User user(Role role, boolean verified) {
        return userRepository.save(new User(UUID.randomUUID(), "funnel-" + UUID.randomUUID() + "@orvix.test", "hash",
                "F", "T", verified, role, LocalDateTime.now()));
    }

    private ResultActions as(User u, MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.header("Authorization", "Bearer " + jwtService.generateToken(u))
                .contentType(MediaType.APPLICATION_JSON));
    }
}

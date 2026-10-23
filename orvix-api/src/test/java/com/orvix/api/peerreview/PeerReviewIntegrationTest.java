package com.orvix.api.peerreview;

import com.orvix.api.config.JwtService;
import com.orvix.api.github.security.TokenEncryptionService;
import com.orvix.api.github.service.GitHubApiClient;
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
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class PeerReviewIntegrationTest {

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
    @Autowired TokenEncryptionService encryption;
    @MockitoBean GitHubApiClient gitHub;

    @Test
    void peersGiveAdvisoryReviewsOnlyWhenTheAuthorAsks() throws Exception {
        when(gitHub.fetchPullRequestFiles(eq("ada-token"), eq("adaobi"), eq("r"), eq(7), anyInt())).thenReturn(List.of(
                new GitHubApiClient.GitHubPRFile("src/Charge.java", "modified", 3, 1, "@@ -1,2 +1,4 @@\n class Charge {\n+  String key;\n }\n")));

        User ada = onboarded("Ada", "Obi");
        UUID adaAssignment = assignmentOf(ada);
        UUID link = pullRequest(ada, adaAssignment, "PR_SUBMITTED", "adaobi", "ada-token");

        // Peers must have shipped work of their own first.
        User ben = onboarded("Ben", "Eze");
        as(ben, get("/api/v1/peer-reviews/queue"))
                .andExpect(jsonPath("$.eligible").value(false))
                .andExpect(jsonPath("$.notEligibleReason").value(containsString("approved")));
        as(ben, get("/api/v1/peer-reviews/submissions/" + link)).andExpect(status().isForbidden());
        ship(ben);

        // Nothing is shown until the author asks.
        as(ben, get("/api/v1/peer-reviews/queue")).andExpect(jsonPath("$.eligible").value(true)).andExpect(jsonPath("$.items.length()").value(0));
        as(ben, get("/api/v1/peer-reviews/submissions/" + link)).andExpect(status().isNotFound());
        as(ben, post("/api/v1/peer-reviews/assignments/" + adaAssignment + "/request")).andExpect(status().isNotFound());
        as(ada, get("/api/v1/peer-reviews/assignments/" + adaAssignment))
                .andExpect(jsonPath("$.requested").value(false))
                .andExpect(jsonPath("$.canRequest").value(true));
        as(ada, post("/api/v1/peer-reviews/assignments/" + adaAssignment + "/request"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.requested").value(true));

        as(ben, get("/api/v1/peer-reviews/queue"))
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].linkId").value(link.toString()))
                .andExpect(jsonPath("$.items[0].authorName").value("Ada O."))
                .andExpect(content().string(not(containsString(ada.getEmail()))));
        as(ben, get("/api/v1/peer-reviews/submissions/" + link))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.prNumber").value(7))
                .andExpect(jsonPath("$.round").value(1))
                .andExpect(jsonPath("$.acceptanceCriteria.length()").value(org.hamcrest.Matchers.greaterThan(0)))
                .andExpect(jsonPath("$.diff.available").value(true))
                .andExpect(jsonPath("$.diff.files[0].filename").value("src/Charge.java"))
                .andExpect(jsonPath("$.myReview").doesNotExist())
                .andExpect(content().string(not(containsString(ada.getEmail()))));

        // Writing the review.
        as(ben, post("/api/v1/peer-reviews/submissions/" + link).content("{\"summary\":\"  \"}")).andExpect(status().isBadRequest());
        String review = """
                {"summary":"Clear change; the key needs a uniqueness guarantee.","strengths":"Small diff.",
                 "suggestions":"Add a unique index on the key.","questions":"What happens on a retry?",
                 "fileComments":[{"path":"src/Charge.java","line":2,"comment":"Should this be final?"},{"path":"x","line":1,"comment":" "}]}""";
        as(ben, post("/api/v1/peer-reviews/submissions/" + link).content(review))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.reviewerName").value("Ben E."))
                .andExpect(jsonPath("$.fileComments.length()").value(1))
                .andExpect(jsonPath("$.fileComments[0].line").value(2));
        as(ben, post("/api/v1/peer-reviews/submissions/" + link).content(review)).andExpect(status().isConflict());
        as(ben, get("/api/v1/peer-reviews/queue")).andExpect(jsonPath("$.items.length()").value(0));

        // Advisory: no state change and no competency evidence for the author.
        assertThat(jdbc.queryForObject("SELECT work_state FROM work_repository_links WHERE id = ?", String.class, link)).isEqualTo("PR_SUBMITTED");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM competency_evidence WHERE user_id = ?", Long.class, ada.getId())).isZero();

        // The author sees it and rates it; nobody else can rate it.
        String reviewId = jdbc.queryForObject("SELECT id::text FROM peer_reviews WHERE reviewer_id = ?", String.class, ben.getId());
        as(ada, get("/api/v1/peer-reviews/assignments/" + adaAssignment))
                .andExpect(jsonPath("$.reviews[0].summary").value("Clear change; the key needs a uniqueness guarantee."))
                .andExpect(jsonPath("$.reviews[0].fileComments[0].path").value("src/Charge.java"));
        as(ben, put("/api/v1/peer-reviews/" + reviewId + "/rating").content("{\"helpful\":true}")).andExpect(status().isNotFound());
        as(ada, put("/api/v1/peer-reviews/" + reviewId + "/rating").content("{\"helpful\":true}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.helpful").value(true));
        as(ben, get("/api/v1/peer-reviews/queue"))
                .andExpect(jsonPath("$.reviewsGiven").value(1))
                .andExpect(jsonPath("$.ratedHelpful").value(1));

        // Another engineer's work stays private: Cara can't read Ada's peer reviews; a reviewer can.
        User cara = onboarded("Cara", "Nwosu");
        ship(cara);
        as(cara, get("/api/v1/peer-reviews/assignments/" + adaAssignment)).andExpect(status().isNotFound());
        User sam = userRepository.save(new User(UUID.randomUUID(), "peer-" + UUID.randomUUID() + "@orvix.test", "hash",
                "Sam", "Reviewer", true, Role.REVIEWER, LocalDateTime.now()));
        as(sam, get("/api/v1/peer-reviews/assignments/" + adaAssignment)).andExpect(jsonPath("$.reviews.length()").value(1));

        // Two peer reviews per round; a new round (after the reviewer's verdict and a resubmission) opens again.
        as(cara, post("/api/v1/peer-reviews/submissions/" + link).content("{\"summary\":\"Looks right to me.\"}")).andExpect(status().isCreated());
        User dan = onboarded("Dan", "Ade");
        ship(dan);
        as(dan, get("/api/v1/peer-reviews/queue")).andExpect(jsonPath("$.items.length()").value(0));
        as(dan, post("/api/v1/peer-reviews/submissions/" + link).content("{\"summary\":\"Late.\"}")).andExpect(status().isConflict());
        jdbc.update("INSERT INTO engineering_reviews (id, work_repository_link_id, reviewer_name, decision, overall_assessment) VALUES (?, ?, 'Sam', 'CHANGES_REQUESTED', 'Add the index.')",
                UUID.randomUUID(), link);
        jdbc.update("UPDATE work_repository_links SET work_state = 'UPDATED' WHERE id = ?", link);
        as(dan, get("/api/v1/peer-reviews/queue")).andExpect(jsonPath("$.items[0].round").value(2));
        as(dan, post("/api/v1/peer-reviews/submissions/" + link).content("{\"summary\":\"The index is there now.\"}"))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.round").value(2));

        // Withdrawing, or the work being approved, closes it to peers.
        as(ada, delete("/api/v1/peer-reviews/assignments/" + adaAssignment + "/request")).andExpect(jsonPath("$.requested").value(false));
        as(ben, get("/api/v1/peer-reviews/submissions/" + link)).andExpect(status().isNotFound());
        as(ada, post("/api/v1/peer-reviews/assignments/" + adaAssignment + "/request")).andExpect(status().isOk());
        jdbc.update("UPDATE work_repository_links SET work_state = 'APPROVED' WHERE id = ?", link);
        as(ben, get("/api/v1/peer-reviews/submissions/" + link)).andExpect(status().isNotFound());
        as(ada, post("/api/v1/peer-reviews/assignments/" + adaAssignment + "/request")).andExpect(status().isConflict());

        // An author whose GitHub token can't be used still gets a readable page, without the code.
        User eve = onboarded("Eve", "Ola");
        UUID eveAssignment = assignmentOf(eve);
        UUID eveLink = pullRequest(eve, eveAssignment, "PR_SUBMITTED", "eveola", null);
        jdbc.update("UPDATE github_connections SET access_token = 'not-a-token' WHERE user_id = ?", eve.getId());
        as(eve, post("/api/v1/peer-reviews/assignments/" + eveAssignment + "/request")).andExpect(status().isOk());
        as(ben, get("/api/v1/peer-reviews/submissions/" + eveLink))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.diff.available").value(false))
                .andExpect(jsonPath("$.diff.note").value(containsString("disconnected")));
    }

    private User onboarded(String first, String last) throws Exception {
        User u = userRepository.save(new User(UUID.randomUUID(), "peer-" + UUID.randomUUID() + "@orvix.test", "hash",
                first, last, true, Role.ENGINEER, LocalDateTime.now()));
        as(u, post("/api/v1/journey/onboarding").content(
                "{\"technologies\":[\"Java\"],\"interests\":[\"Payments\"],\"industries\":[\"FinTech\"],\"experienceLevel\":\"Beginner\"}"))
                .andExpect(status().isCreated());
        return u;
    }

    private UUID assignmentOf(User u) {
        return jdbc.queryForObject("SELECT id FROM engineer_assignments WHERE user_id = ?", UUID.class, u.getId());
    }

    /** A connected GitHub account, repository, linked work in the given state, and pull request #7. */
    private UUID pullRequest(User u, UUID assignment, String state, String login, String token) {
        UUID conn = UUID.randomUUID(), repo = UUID.randomUUID(), link = UUID.randomUUID();
        long ghId = Math.abs(u.getId().getMostSignificantBits() % 1_000_000);
        jdbc.update("INSERT INTO github_connections (id, user_id, github_user_id, github_username, access_token) VALUES (?, ?, ?, ?, ?)",
                conn, u.getId(), ghId, login, encryption.encrypt(token == null ? "unused" : token));
        jdbc.update("INSERT INTO github_repositories (id, connection_id, github_repo_id, name, full_name, owner, html_url) VALUES (?, ?, ?, 'r', ?, ?, ?)",
                repo, conn, ghId, login + "/r", login, "https://github.com/" + login + "/r");
        jdbc.update("INSERT INTO work_repository_links (id, assignment_id, github_repository_id, work_state, recommended_branch) VALUES (?, ?, ?, ?, 'feature/x')",
                link, assignment, repo, state);
        jdbc.update("""
                INSERT INTO github_pull_requests (id, work_repository_link_id, github_pr_id, pr_number, title, html_url, source_branch, target_branch, author_username)
                VALUES (?, ?, ?, 7, 'Idempotency keys', ?, 'feature/x', 'main', ?)""",
                UUID.randomUUID(), link, ghId, "https://github.com/" + login + "/r/pull/7", login);
        return link;
    }

    /** Gives the user an approved ticket of their own. */
    private void ship(User u) {
        pullRequest(u, assignmentOf(u), "APPROVED", "gh" + u.getFirstName().toLowerCase(), "t");
    }

    private ResultActions as(User u, MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.header("Authorization", "Bearer " + jwtService.generateToken(u))
                .contentType(MediaType.APPLICATION_JSON));
    }
}

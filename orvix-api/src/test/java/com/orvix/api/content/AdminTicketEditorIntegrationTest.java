package com.orvix.api.content;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.github.entity.GitHubConnection;
import com.orvix.api.github.entity.GitHubRepositoryEntity;
import com.orvix.api.github.entity.WorkRepositoryLink;
import com.orvix.api.github.entity.WorkState;
import com.orvix.api.github.repository.GitHubConnectionRepository;
import com.orvix.api.github.repository.GitHubRepositoryRepository;
import com.orvix.api.github.repository.WorkRepositoryLinkRepository;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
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
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class AdminTicketEditorIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    // Seeded PayFlow content (V3, V4, V10).
    static final String PAYFLOW = "00000000-0000-0000-0000-000000000001";
    static final String PAYFLOW_SPRINT = "20000000-0000-0000-0000-000000000001";
    static final String PAYFLOW_REPO = "50000000-0000-0000-0000-000000000001";
    static final String STREAMBOX_REPO = "50000000-0000-0000-0000-000000000002";
    static final String IMPLEMENTATION = "c0000000-0000-0000-0000-000000000001";

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired JwtService jwtService;
    @Autowired WorkAssignmentRepository ticketRepository;
    @Autowired EngineerAssignmentRepository assignmentRepository;
    @Autowired GitHubConnectionRepository connectionRepository;
    @Autowired GitHubRepositoryRepository githubRepoRepository;
    @Autowired WorkRepositoryLinkRepository linkRepository;
    @Autowired JdbcTemplate jdbc;

    private User admin;
    private User engineer;
    private final String run = UUID.randomUUID().toString().substring(0, 8);

    @BeforeEach
    void setUp() {
        admin = user("admin", Role.ADMIN);
        engineer = user("engineer", Role.ENGINEER);
    }

    @Test
    void onlyAdministratorsCanEditContent() throws Exception {
        as(engineer, get("/api/v1/admin/content/tickets")).andExpect(status().isForbidden());
        as(engineer, post("/api/v1/admin/content/tickets").content(json(ticket("Nope", true)))).andExpect(status().isForbidden());
        as(admin, get("/api/v1/admin/content/tickets")).andExpect(status().isOk());
    }

    @Test
    void optionsListCompaniesWithTheirTeamsSprintsAndRepositories() throws Exception {
        as(admin, get("/api/v1/admin/content/tickets/options"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.companies[?(@.name=='PayFlow')].teams[*].sprints[?(@.id=='" + PAYFLOW_SPRINT + "')]").exists())
                .andExpect(jsonPath("$.companies[?(@.name=='PayFlow')].repositories[0].name").exists())
                .andExpect(jsonPath("$.categories[0].label").exists())
                .andExpect(jsonPath("$.difficulties[0]").value("BEGINNER"));
    }

    @Test
    void draftsCanBeIncompleteButPublishingNeedsAWholeTicket() throws Exception {
        String id = create(ticket("TASK-900: Draft only", false));
        as(admin, get("/api/v1/admin/content/tickets/" + id))
                .andExpect(jsonPath("$.publication").value("DRAFT"))
                .andExpect(jsonPath("$.companyId").value(PAYFLOW));

        as(admin, post("/api/v1/admin/content/tickets/" + id + "/publication").content("{\"publication\":\"PUBLISHED\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("at least one acceptance criterion")));

        as(admin, put("/api/v1/admin/content/tickets/" + id).content(json(ticket("TASK-900: Now complete", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.acceptanceCriteria.length()").value(2))
                .andExpect(jsonPath("$.notes[0].authorRole").value("Staff Engineer"));
        as(admin, post("/api/v1/admin/content/tickets/" + id + "/publication").content("{\"publication\":\"PUBLISHED\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.publication").value("PUBLISHED"));

        // A live ticket can't be edited back into an incomplete state.
        as(admin, put("/api/v1/admin/content/tickets/" + id).content(json(ticket("TASK-900: Broken", false))))
                .andExpect(status().isBadRequest());
        as(admin, get("/api/v1/admin/content/tickets/" + id)).andExpect(jsonPath("$.title").value("TASK-900: Now complete"));

        Integer audited = jdbc.queryForObject(
                "SELECT count(*) FROM audit_logs WHERE target_id = ?::uuid AND target_type = 'TICKET'", Integer.class, id);
        assertThat(audited).isGreaterThanOrEqualTo(3); // created, edited, published
    }

    @Test
    void theRepositoryMustBelongToTheSprintsCompany() throws Exception {
        Map<String, Object> body = ticket("Cross-company", true);
        body.put("repositoryId", STREAMBOX_REPO);
        as(admin, post("/api/v1/admin/content/tickets").content(json(body)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("The repository must belong to the same company as the sprint."));
    }

    @Test
    void engineersMoveToTheNextPublishedTicketOnlyAfterFinishingTheirCurrentOne() throws Exception {
        // Drafts and archived tickets are never handed out, even when they sort first.
        String draft = create(withSequence(ticket("TASK-000: Hidden draft", true), -100));
        String archived = create(withSequence(ticket("TASK-001: Archived", true), -90));
        publication(archived, "PUBLISHED");
        publication(archived, "ARCHIVED");
        String next = create(withSequence(ticket("TASK-950: Your second ticket", true), 100000));
        publication(next, "PUBLISHED");

        as(engineer, post("/api/v1/journey/onboarding").content(
                "{\"technologies\":[\"Java\"],\"interests\":[\"Payments\"],\"industries\":[\"FinTech\"],\"experienceLevel\":\"Beginner\"}"))
                .andExpect(status().isCreated());
        EngineerAssignment first = assignmentRepository.findActiveByUserId(engineer.getId()).orElseThrow();
        assertThat(first.getWorkAssignmentId().toString()).isNotIn(draft, archived);

        as(engineer, get("/api/v1/journey/workspace"))
                .andExpect(jsonPath("$.next.currentFinished").value(false))
                .andExpect(jsonPath("$.next.nextTitle").doesNotExist());
        as(engineer, post("/api/v1/journey/workspace/next"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.startsWith("Finish your current ticket first")));

        // Work through the company's published tickets until "TASK-950" comes up.
        String title = null;
        // PayFlow's seeded tickets come first (sequence < 100000); walk through them all.
        for (int i = 0; i < 40 && !"TASK-950: Your second ticket".equals(title); i++) {
            finish(assignmentRepository.findActiveByUserId(engineer.getId()).orElseThrow());
            as(engineer, get("/api/v1/today"))
                    .andExpect(jsonPath("$.nextAction.kind").value("NEXT_TICKET"))
                    .andExpect(jsonPath("$.nextAction.cta").value("Start next ticket"));
            JsonNode ws = objectMapper.readTree(as(engineer, post("/api/v1/journey/workspace/next"))
                    .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
            title = ws.path("assignment").path("title").asText();
            assertThat(title).isNotIn("TASK-000: Hidden draft", "TASK-001: Archived");
        }
        assertThat(title).isEqualTo("TASK-950: Your second ticket");

        // Finished tickets are kept as history; exactly one stays active.
        Integer active = jdbc.queryForObject("SELECT count(*) FROM engineer_assignments WHERE user_id = ? AND status = 'ACTIVE'",
                Integer.class, engineer.getId());
        Integer completed = jdbc.queryForObject("SELECT count(*) FROM engineer_assignments WHERE user_id = ? AND status = 'COMPLETED'",
                Integer.class, engineer.getId());
        assertThat(active).isEqualTo(1);
        assertThat(completed).isGreaterThanOrEqualTo(1);

        // Out of tickets: a clear message, not an error page.
        finish(assignmentRepository.findActiveByUserId(engineer.getId()).orElseThrow());
        as(engineer, post("/api/v1/journey/workspace/next"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("finished every ticket at PayFlow")));
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    private void finish(EngineerAssignment assignment) {
        GitHubConnection connection = connectionRepository.findAll().stream()
                .filter(c -> c.getUserId().equals(engineer.getId())).findFirst()
                .orElseGet(() -> connectionRepository.save(new GitHubConnection(UUID.randomUUID(), engineer.getId(),
                        Math.abs(UUID.randomUUID().getMostSignificantBits() % 1_000_000L), "eng-" + run,
                        "https://github.com/avatar.png", "https://github.com/eng", "mock_token", "repo")));
        GitHubRepositoryEntity repo = githubRepoRepository.save(new GitHubRepositoryEntity(UUID.randomUUID(), connection.getId(),
                Math.abs(UUID.randomUUID().getLeastSignificantBits() % 1_000_000L), "payflow-api-" + assignment.getId(),
                "eng/payflow-api-" + assignment.getId(), "eng",
                "main", false, "https://github.com/eng/payflow-api", OffsetDateTime.now()));
        linkRepository.save(new WorkRepositoryLink(UUID.randomUUID(), assignment.getId(), repo.getId(), WorkState.APPROVED, "feature/x"));
    }

    private String create(Map<String, Object> body) throws Exception {
        String response = as(admin, post("/api/v1/admin/content/tickets").content(json(body)))
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(response).get("id").asText();
    }

    private void publication(String id, String value) throws Exception {
        as(admin, post("/api/v1/admin/content/tickets/" + id + "/publication").content("{\"publication\":\"" + value + "\"}"))
                .andExpect(status().isOk());
    }

    private static Map<String, Object> withSequence(Map<String, Object> body, int sequence) {
        body.put("sequence", sequence);
        return body;
    }

    private static Map<String, Object> ticket(String title, boolean complete) {
        Map<String, Object> b = new LinkedHashMap<>();
        b.put("sprintId", PAYFLOW_SPRINT);
        b.put("repositoryId", PAYFLOW_REPO);
        b.put("categoryId", IMPLEMENTATION);
        b.put("title", title);
        b.put("description", complete ? "Make refunds idempotent." : "");
        b.put("businessContext", complete ? "Merchants see double refunds." : "");
        b.put("engineeringContext", complete ? "RefundService retries on timeout." : "");
        b.put("requirements", complete ? "Deduplicate by idempotency key." : "");
        b.put("estimatedMinutes", 90);
        b.put("difficulty", "INTERMEDIATE");
        b.put("acceptanceCriteria", complete ? List.of("Retries return the first result.", "Keys expire after 24h.") : List.of());
        b.put("notes", complete ? List.of(Map.of("authorRole", "Staff Engineer", "content", "Look at RefundService.")) : List.of());
        b.put("completionRequirements", complete ? List.of(Map.of("requirementType", "PULL_REQUEST", "description", "Open a PR.")) : List.of());
        return b;
    }

    private User user(String name, Role role) {
        return userRepository.save(new User(UUID.randomUUID(), name + "-" + run + "@orvix.test", "hash",
                name, "Tester", true, role, LocalDateTime.now()));
    }

    private String json(Object body) throws Exception {
        return objectMapper.writeValueAsString(body);
    }

    private ResultActions as(User u, MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.header("Authorization", "Bearer " + jwtService.generateToken(u))
                .contentType(MediaType.APPLICATION_JSON));
    }
}

package com.orvix.api.starter;

import com.orvix.api.config.JwtService;
import com.orvix.api.github.entity.GitHubConnection;
import com.orvix.api.github.repository.GitHubConnectionRepository;
import com.orvix.api.github.security.TokenEncryptionService;
import com.orvix.api.github.service.GitHubApiClient;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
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
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class StarterIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @MockitoBean GitHubApiClient gitHub;
    @Autowired MockMvc mockMvc;
    @Autowired UserRepository userRepository;
    @Autowired GitHubConnectionRepository connectionRepository;
    @Autowired TokenEncryptionService encryption;
    @Autowired JwtService jwtService;

    private User engineer;

    @BeforeEach
    void setUp() throws Exception {
        engineer = userRepository.save(new User(UUID.randomUUID(), "starter-" + UUID.randomUUID() + "@orvix.test", "hash",
                "Ada", "Obi", true, Role.ENGINEER, LocalDateTime.now()));
        // Go + Supply Chain places the engineer at Haulr, whose first ticket uses a Go repository.
        as(post("/api/v1/journey/onboarding").content(
                "{\"technologies\":[\"Go\"],\"interests\":[\"APIs\"],\"industries\":[\"Supply Chain\"],\"experienceLevel\":\"Beginner\"}"))
                .andExpect(status().isCreated());
    }

    @Test
    void creatingAStarterNeedsGitHubWithTheWorkflowPermission() throws Exception {
        as(get("/api/v1/journey/workspace/starter"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.githubConnected").value(false))
                .andExpect(jsonPath("$.language").value("Go"))
                .andExpect(jsonPath("$.repository").doesNotExist());
        as(post("/api/v1/journey/workspace/starter"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("GITHUB_NOT_CONNECTED"));

        connect("read:user,user:email,repo");
        as(post("/api/v1/journey/workspace/starter"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("GITHUB_RECONNECT"));
        verify(gitHub, never()).createRepository(any(), any(), any(), anyBoolean());
    }

    @Test
    void createsTheStarterInOneCommitAndReportsChecksPerCriterion() throws Exception {
        connect("read:user,user:email,repo,workflow");
        when(gitHub.createRepository(anyString(), anyString(), anyString(), anyBoolean())).thenAnswer(inv -> {
            String name = inv.getArgument(1);
            if (!name.endsWith("-2")) throw new GitHubApiClient.RepositoryNameTakenException(name);
            return new GitHubApiClient.CreatedRepository(4242L, name, "ada/" + name, "ada", "main", false, "https://github.com/ada/" + name);
        });

        as(post("/api/v1/journey/workspace/starter").content("{\"private\":false}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.repository.fullName").value(org.hamcrest.Matchers.startsWith("ada/orvix-hlr-")))
                .andExpect(jsonPath("$.repository.fullName").value(org.hamcrest.Matchers.endsWith("-2")))
                .andExpect(jsonPath("$.checks.status").value("NO_RUNS"));

        @SuppressWarnings("unchecked")
        ArgumentCaptor<Map<String, String>> files = ArgumentCaptor.forClass(Map.class);
        verify(gitHub).commitFiles(anyString(), eq("ada"), endsWith("-2"), eq("main"), files.capture(), anyString());
        assertThat(files.getValue()).containsKeys("README.md", StarterGenerator.WORKFLOW_PATH, "go.mod", "acceptance_test.go");
        assertThat(files.getValue().get("README.md")).contains("Haulr").contains("## Acceptance criteria");
        long criteria = files.getValue().get("acceptance_test.go").lines().filter(l -> l.startsWith("func TestCriterion")).count();
        assertThat(criteria).isGreaterThanOrEqualTo(3);

        // The workspace reads the latest "Orvix checks" run and breaks it down per criterion.
        when(gitHub.listWorkflowRuns(anyString(), eq("ada"), anyString())).thenReturn(List.of(
                new GitHubApiClient.WorkflowRun(77L, "Something else", "main", "aaa", "completed", "success", "u", "t"),
                new GitHubApiClient.WorkflowRun(78L, StarterGenerator.WORKFLOW_NAME, "feature/x", "abcdef1234", "completed", "failure",
                        "https://github.com/ada/x/actions/runs/78", "2026-10-23T12:00:00Z")));
        when(gitHub.listRunSteps(anyString(), eq("ada"), anyString(), eq(78L))).thenReturn(List.of(
                new GitHubApiClient.RunStep("Set up job", "completed", "success", 1),
                new GitHubApiClient.RunStep("Build", "completed", "success", 3),
                new GitHubApiClient.RunStep("Health check", "completed", "success", 4),
                new GitHubApiClient.RunStep("Criterion 1: Pings outside the valid range are rejected", "completed", "success", 5),
                new GitHubApiClient.RunStep("Criterion 2: Duplicates are dropped", "completed", "failure", 6)));
        as(get("/api/v1/journey/workspace/starter"))
                .andExpect(jsonPath("$.checks.status").value("COMPLETED"))
                .andExpect(jsonPath("$.checks.conclusion").value("failure"))
                .andExpect(jsonPath("$.checks.commit").value("abcdef1"))
                .andExpect(jsonPath("$.checks.criteriaPassed").value(1))
                .andExpect(jsonPath("$.checks.criteriaTotal").value((int) criteria))
                .andExpect(jsonPath("$.checks.steps.length()").value(4))
                .andExpect(jsonPath("$.checks.steps[2].kind").value("CRITERION"))
                .andExpect(jsonPath("$.checks.steps[2].criterion").value(1));

        // One repository per ticket.
        as(post("/api/v1/journey/workspace/starter"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.code").value("STARTER_EXISTS"));
    }

    private void connect(String scope) {
        connectionRepository.save(new GitHubConnection(UUID.randomUUID(), engineer.getId(), Math.abs(UUID.randomUUID().getMostSignificantBits() % 1_000_000_000L),
                "ada", "https://github.com/ada.png", "https://github.com/ada", encryption.encrypt("gho_test"), scope));
    }

    private ResultActions as(MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.header("Authorization", "Bearer " + jwtService.generateToken(engineer))
                .contentType(MediaType.APPLICATION_JSON));
    }
}

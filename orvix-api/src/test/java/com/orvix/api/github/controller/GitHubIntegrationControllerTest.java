package com.orvix.api.github.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.github.dto.ConnectRepoRequest;
import com.orvix.api.github.dto.SubmitPRRequest;
import com.orvix.api.github.entity.WorkState;
import com.orvix.api.github.security.TokenEncryptionService;
import com.orvix.api.github.service.GitHubApiClient;
import com.orvix.api.identity.dto.SignupRequest;
import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;

import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class GitHubIntegrationControllerTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private TokenEncryptionService tokenEncryptionService;

    @Autowired
    private EngineerAssignmentRepository assignmentRepository;

    @Autowired
    private com.orvix.api.identity.repository.UserRepository userRepository;

    @MockitoBean
    private GitHubApiClient gitHubApiClient;

    private static String authToken;
    private static UUID userId;
    private static UUID assignmentId;
    private static String oauthState;

    @BeforeEach
    void setupMocks() {
        // Setup GitHub API client mocks
        when(gitHubApiClient.exchangeCodeForToken(anyString())).thenReturn("gho_mock_access_token_12345");

        when(gitHubApiClient.fetchUserProfile(anyString())).thenReturn(
            new GitHubApiClient.GitHubUserProfile(123456L, "majek-engineer", "https://github.com/avatar.png", "https://github.com/majek-engineer", "Majek Engineer", "majek@orvix-test.dev")
        );

        when(gitHubApiClient.fetchUserRepositories(anyString())).thenReturn(List.of(
            new GitHubApiClient.GitHubUserRepo(999L, "payflow-api", "majek-engineer/payflow-api", "majek-engineer", "main", false, "https://github.com/majek-engineer/payflow-api", "2026-08-10T00:00:00Z"),
            new GitHubApiClient.GitHubUserRepo(888L, "other-repo", "majek-engineer/other-repo", "majek-engineer", "main", false, "https://github.com/majek-engineer/other-repo", "2026-08-10T00:00:00Z")
        ));

        when(gitHubApiClient.fetchPullRequest(anyString(), anyString(), anyString(), anyInt())).thenReturn(
            new GitHubApiClient.GitHubPRDetails(
                4242L, 42, "Improve Payment Retry Reliability", "PR Description",
                "https://github.com/majek-engineer/payflow-api/pull/42",
                "feature/payment-retry", "main", "majek-engineer", "open", false
            )
        );
    }

    @Test
    @Order(1)
    void setupUserAndAssignment() throws Exception {
        String email = "github_tester_" + UUID.randomUUID().toString().substring(0, 8) + "@orvix-test.dev";
        MvcResult signupResult = mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SignupRequest(email, "StrongPassword1!", "Test", "User"))))
                .andExpect(status().isCreated())
                .andReturn();

        String content = signupResult.getResponse().getContentAsString();
        authToken = objectMapper.readTree(content).get("token").asText();
        
        userId = userRepository.findByEmail(email).orElseThrow().getId();

        // Create assignment for user using seeded work_assignment_id
        UUID seededWorkId = UUID.fromString("a1000000-0000-0000-0000-000000000001");
        assignmentId = UUID.randomUUID();
        EngineerAssignment assignment = new EngineerAssignment(
            assignmentId, userId, null, seededWorkId, "ACTIVE", LocalDateTime.now()
        );
        assignmentRepository.save(assignment);
    }

    @Test
    @Order(2)
    void shouldGenerateConnectUrlWithState() throws Exception {
        MvcResult result = mockMvc.perform(get("/api/v1/github/connect-url")
                .header("Authorization", "Bearer " + authToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authorizeUrl").exists())
                .andExpect(jsonPath("$.state").exists())
                .andReturn();

        oauthState = objectMapper.readTree(result.getResponse().getContentAsString()).get("state").asText();
    }

    @Test
    @Order(3)
    void shouldHandleOAuthCallbackAndEncryptToken() throws Exception {
        mockMvc.perform(get("/api/v1/github/oauth/callback")
                .param("code", "valid_oauth_code")
                .param("state", oauthState))
                .andExpect(status().is3xxRedirection())
                .andExpect(header().string("Location", "http://localhost:3000/journey?github=connected"));

        // Verify status is now connected
        mockMvc.perform(get("/api/v1/github/status")
                .header("Authorization", "Bearer " + authToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.connected").value(true))
                .andExpect(jsonPath("$.githubUsername").value("majek-engineer"));
    }

    @Test
    @Order(4)
    void shouldTestTokenEncryptionDecryptionService() {
        String secretToken = "gho_super_secret_oauth_token";
        String encrypted = tokenEncryptionService.encrypt(secretToken);
        Assertions.assertNotEquals(secretToken, encrypted);
        String decrypted = tokenEncryptionService.decrypt(encrypted);
        Assertions.assertEquals(secretToken, decrypted);
    }

    @Test
    @Order(5)
    void shouldListUserRepositories() throws Exception {
        mockMvc.perform(get("/api/v1/github/repositories")
                .header("Authorization", "Bearer " + authToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].name").value("payflow-api"))
                .andExpect(jsonPath("$[0].fullName").value("majek-engineer/payflow-api"));
    }

    @Test
    @Order(6)
    void shouldConnectRepositoryToAssignment() throws Exception {
        ConnectRepoRequest request = new ConnectRepoRequest("majek-engineer/payflow-api");

        mockMvc.perform(post("/api/v1/github/assignments/" + assignmentId + "/repository")
                .header("Authorization", "Bearer " + authToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workState").value("REPOSITORY_CONNECTED"))
                .andExpect(jsonPath("$.connectedRepo.fullName").value("majek-engineer/payflow-api"))
                .andExpect(jsonPath("$.recommendedBranch").exists())
                .andExpect(jsonPath("$.gitCheckoutCommand").value(org.hamcrest.Matchers.startsWith("git checkout -b feature/")));
    }

    @Test
    @Order(7)
    void shouldSubmitPullRequestSuccessfully() throws Exception {
        SubmitPRRequest request = new SubmitPRRequest("https://github.com/majek-engineer/payflow-api/pull/42");

        mockMvc.perform(post("/api/v1/github/assignments/" + assignmentId + "/pull-request")
                .header("Authorization", "Bearer " + authToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workState").value("UNDER_REVIEW"))
                .andExpect(jsonPath("$.pullRequest.prNumber").value(42))
                .andExpect(jsonPath("$.pullRequest.title").value("Improve Payment Retry Reliability"))
                .andExpect(jsonPath("$.pullRequest.authorUsername").value("majek-engineer"));
    }

    @Test
    @Order(8)
    void shouldRejectPRSubmittedByDifferentGitHubUser() throws Exception {
        // Mock GitHub returning a PR by someone else
        when(gitHubApiClient.fetchPullRequest(anyString(), anyString(), anyString(), anyInt())).thenReturn(
            new GitHubApiClient.GitHubPRDetails(
                9999L, 99, "Other user's PR", "Description",
                "https://github.com/majek-engineer/payflow-api/pull/99",
                "feature/other", "main", "imposter-engineer", "open", false
            )
        );

        SubmitPRRequest request = new SubmitPRRequest("https://github.com/majek-engineer/payflow-api/pull/99");

        mockMvc.perform(post("/api/v1/github/assignments/" + assignmentId + "/pull-request")
                .header("Authorization", "Bearer " + authToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("does not match your connected GitHub account")));
    }

    @Test
    @Order(9)
    void shouldRejectPRForDifferentRepository() throws Exception {
        SubmitPRRequest request = new SubmitPRRequest("https://github.com/majek-engineer/other-repo/pull/42");

        mockMvc.perform(post("/api/v1/github/assignments/" + assignmentId + "/pull-request")
                .header("Authorization", "Bearer " + authToken)
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value(org.hamcrest.Matchers.containsString("does not match the connected repository")));
    }

    @Test
    @Order(10)
    void shouldRejectWebhookWithInvalidSignature() throws Exception {
        String payload = "{\"action\":\"opened\"}";
        mockMvc.perform(post("/api/v1/github/webhook")
                .header("X-Hub-Signature-256", "sha256=invalid_signature_hash")
                .header("X-GitHub-Delivery", UUID.randomUUID().toString())
                .header("X-GitHub-Event", "pull_request")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @Order(11)
    void shouldVerifyWebhookSignatureAndProcessEvent() throws Exception {
        String payload = String.format("""
            {
                "action": "closed",
                "number": 42,
                "pull_request": {
                    "id": 4242,
                    "number": 42,
                    "merged": true
                },
                "repository": {
                    "full_name": "majek-engineer/payflow-api"
                }
            }
            """);

        String secret = "orvix-dev-webhook-secret";
        String signature = calculateHmacSha256(payload, secret);
        String deliveryId = UUID.randomUUID().toString();

        // 1. Process webhook (PR merged -> WorkState COMPLETED)
        mockMvc.perform(post("/api/v1/github/webhook")
                .header("X-Hub-Signature-256", "sha256=" + signature)
                .header("X-GitHub-Delivery", deliveryId)
                .header("X-GitHub-Event", "pull_request")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
                .andExpect(status().isOk());

        // 2. Verify state is now COMPLETED
        mockMvc.perform(get("/api/v1/github/assignments/" + assignmentId + "/work-state")
                .header("Authorization", "Bearer " + authToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.workState").value("COMPLETED"));

        // 3. Re-sent webhook with same delivery ID should be handled idempotently
        mockMvc.perform(post("/api/v1/github/webhook")
                .header("X-Hub-Signature-256", "sha256=" + signature)
                .header("X-GitHub-Delivery", deliveryId)
                .header("X-GitHub-Event", "pull_request")
                .contentType(MediaType.APPLICATION_JSON)
                .content(payload))
                .andExpect(status().isOk());
    }

    private String calculateHmacSha256(String data, String key) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        SecretKeySpec secretKey = new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
        mac.init(secretKey);
        byte[] hmacBytes = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
        StringBuilder hexString = new StringBuilder();
        for (byte b : hmacBytes) {
            hexString.append(String.format("%02x", b));
        }
        return hexString.toString();
    }
}

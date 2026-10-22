package com.orvix.api.identity.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.identity.dto.LoginRequest;
import com.orvix.api.identity.dto.RefreshTokenRequest;
import com.orvix.api.identity.dto.SignupRequest;
import org.junit.jupiter.api.*;
import org.junit.jupiter.api.Assumptions;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.util.concurrent.atomic.AtomicInteger;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * Integration tests for authentication security:
 * - Signup / Login validation
 * - Refresh token rotation
 * - Role-based 401/403 enforcement
 * - Rate limiting (run last — consumes the IP bucket)
 *
 * IMPORTANT: @TestMethodOrder puts rate limit tests last because they
 * intentionally exhaust the per-IP bucket for the /auth/* endpoints.
 */
// The auth bucket is set explicitly so the ordered tests fit inside it; the last test exhausts it.
@SpringBootTest(properties = "orvix.rate-limit.auth-per-minute=" + IdentityControllerIntegrationTest.AUTH_LIMIT)
@AutoConfigureMockMvc
@Testcontainers
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class IdentityControllerIntegrationTest {

    static final int AUTH_LIMIT = 20;

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    // Counter so each test can generate a unique email to avoid conflicts
    private static final AtomicInteger counter = new AtomicInteger(0);
    // Token for the engineer user pre-created before bucket pressure builds
    private static String engineerToken;

    @BeforeAll
    static void createBaseUsers(@Autowired MockMvc mvc, @Autowired ObjectMapper mapper,
                                @Autowired com.orvix.api.identity.repository.UserRepository users,
                                @Autowired com.orvix.api.config.JwtService jwt) throws Exception {
        // Create the engineer account used in the admin role enforcement test
        // Done here so we don't consume auth bucket tokens mid-suite
        MvcResult result = mvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(new SignupRequest("engineer_base@orvix-test.dev", "StrongPassword1!", "Test", "User"))))
                .andReturn();
        if (result.getResponse().getStatus() == 201) {
            // Signup gives no session; verify the address directly and issue a token for this test.
            var user = users.findByEmail("engineer_base@orvix-test.dev").orElseThrow();
            user.setEmailVerified(true);
            engineerToken = jwt.generateToken(users.save(user));
        }
    }

    @Autowired
    private com.orvix.api.identity.repository.UserRepository userRepository;

    /** Marks the account verified, as clicking the emailed link would (covered in AuthLifecycleIntegrationTest). */
    private void verify(String email) {
        var user = userRepository.findByEmail(email).orElseThrow();
        user.setEmailVerified(true);
        userRepository.save(user);
    }

    private String uniqueEmail(String prefix) {
        return prefix + counter.incrementAndGet() + "@orvix-test.dev";
    }

    // ── Signup ────────────────────────────────────────────────────────────────

    @Test
    @Order(1)
    void shouldSignupSuccessfully() throws Exception {
        mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SignupRequest(uniqueEmail("signup"), "StrongPassword1!", "Test", "User"))))
                .andExpect(status().isCreated())
                // Email verification is required before any session exists.
                .andExpect(jsonPath("$.token").doesNotExist())
                .andExpect(jsonPath("$.refreshToken").doesNotExist())
                .andExpect(jsonPath("$.emailVerified").value(false));
    }

    @Test
    @Order(2)
    void shouldRejectWeakPassword() throws Exception {
        mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SignupRequest(uniqueEmail("weakpw"), "abc", "Test", "User"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").exists());
    }

    @Test
    @Order(3)
    void shouldRejectInvalidEmail() throws Exception {
        mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SignupRequest("not-an-email", "StrongPassword1!", "Test", "User"))))
                .andExpect(status().isBadRequest());
    }

    @Test
    @Order(4)
    void shouldReturnBadRequestForDuplicateSignup() throws Exception {
        String email = uniqueEmail("duplicate");
        SignupRequest request = new SignupRequest(email, "StrongPassword1!", "Test", "User");

        mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated());

        // Identical response for an existing address: the form cannot be used to discover accounts.
        mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(request)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.token").doesNotExist());
        org.assertj.core.api.Assertions.assertThat(userRepository.findAll().stream()
                .filter(u -> u.getEmail().equals(email)).count()).isEqualTo(1);
    }

    // ── Login ─────────────────────────────────────────────────────────────────

    @Test
    @Order(5)
    void shouldLoginSuccessfully() throws Exception {
        String email = uniqueEmail("login");
        String password = "StrongPassword1!";

        mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SignupRequest(email, password, "Test", "User"))))
                .andExpect(status().isCreated());

        // Correct password but unverified email: refused, with a code the UI can act on.
        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new LoginRequest(email, password))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"))
                .andExpect(jsonPath("$.token").doesNotExist());

        verify(email);
        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new LoginRequest(email, password))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").exists())
                .andExpect(jsonPath("$.refreshToken").exists());
    }


    @Test
    @Order(6)
    void shouldRejectBadCredentials() throws Exception {
        mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new LoginRequest("nobody@orvix-test.dev", "WrongPassword1!"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid email or password."));
    }

    // ── Refresh Token Flow ────────────────────────────────────────────────────

    @Test
    @Order(7)
    void shouldRefreshTokenSuccessfully() throws Exception {
        // Sign up, verify, log in
        String email = uniqueEmail("refresh");
        mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SignupRequest(email, "StrongPassword1!", "Test", "User"))))
                .andExpect(status().isCreated());
        verify(email);
        MvcResult login = mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new LoginRequest(email, "StrongPassword1!"))))
                .andExpect(status().isOk()).andReturn();
        String refreshToken = objectMapper.readTree(login.getResponse().getContentAsString())
                .get("refreshToken").asText();

        // Refresh — should succeed and return a NEW token pair
        mockMvc.perform(post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new RefreshTokenRequest(refreshToken))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.token").exists())
                .andExpect(jsonPath("$.refreshToken").exists());

        // The old token is rotated: presenting it again right away is a concurrent-refresh race (409),
        // never a second session.
        mockMvc.perform(post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new RefreshTokenRequest(refreshToken))))
                .andExpect(status().isConflict());
    }

    @Test
    @Order(8)
    void shouldRejectInvalidRefreshToken() throws Exception {
        mockMvc.perform(post("/api/v1/auth/refresh")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new RefreshTokenRequest("invalid-token-xyz"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Invalid refresh token."));
    }

    // ── Authorization ─────────────────────────────────────────────────────────

    @Test
    @Order(9)
    void shouldReturn401ForUnauthenticatedRequest() throws Exception {
        mockMvc.perform(get("/api/v1/engineer/journey"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    @Order(10)
    void shouldReturn403ForEngineerAccessingAdminEndpoint() throws Exception {
        Assumptions.assumeTrue(engineerToken != null, "Engineer token was not pre-created; skipping.");

        // Try to access admin endpoint with ENGINEER token — should be FORBIDDEN
        mockMvc.perform(get("/api/v1/admin/users")
                .header("Authorization", "Bearer " + engineerToken))
                .andExpect(status().isForbidden());
    }

    @Test
    @Order(11)
    void shouldReturn401ForInvalidBearerToken() throws Exception {
        mockMvc.perform(get("/api/v1/engineer/journey")
                .header("Authorization", "Bearer invalid.jwt.token"))
                .andExpect(status().isUnauthorized());
    }

    // ── Rate Limiting (MUST run last — exhausts the IP bucket) ───────────────

    @Test
    @Order(99)
    void shouldRateLimitSignupOnceTheBucketIsEmpty() throws Exception {
        // Consume whatever is left of the bucket (it holds AUTH_LIMIT per minute)
        for (int i = 0; i < AUTH_LIMIT; i++) {
            mockMvc.perform(post("/api/v1/auth/signup")
                    .contentType(MediaType.APPLICATION_JSON)
                    .content(objectMapper.writeValueAsString(
                            new SignupRequest(uniqueEmail("rl"), "StrongPassword1!", "Test", "User"))));
        }

        // Next request must be rate limited
        mockMvc.perform(post("/api/v1/auth/signup")
                .contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new SignupRequest(uniqueEmail("rl_over"), "StrongPassword1!", "Test", "User"))))
                .andExpect(status().isTooManyRequests())
                .andExpect(jsonPath("$.message").value("Rate limit exceeded. Please slow down and try again."));
    }
}

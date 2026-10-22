package com.orvix.api.identity.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.dto.LoginRequest;
import com.orvix.api.identity.dto.RefreshTokenRequest;
import com.orvix.api.identity.dto.SignupRequest;
import com.orvix.api.identity.entity.RefreshToken;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.EmailVerificationTokenRepository;
import com.orvix.api.identity.repository.PasswordResetTokenRepository;
import com.orvix.api.identity.repository.RefreshTokenRepository;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.identity.security.TokenHasher;
import com.orvix.api.identity.service.EmailVerificationService;
import com.orvix.api.identity.service.PasswordResetService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * The account and session lifecycle against PostgreSQL: email verification policy, hashed and
 * single-use tokens, and access-token revocation. Email delivery is not exercised here (no SMTP);
 * raw tokens are obtained from the services, which is what the email would contain.
 */
@SpringBootTest(properties = "orvix.rate-limit.auth-per-minute=1000")
@AutoConfigureMockMvc
@Testcontainers
class AuthLifecycleIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    private static final String PASSWORD = "StrongPassword1!";

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired RefreshTokenRepository refreshTokenRepository;
    @Autowired EmailVerificationTokenRepository verificationTokenRepository;
    @Autowired PasswordResetTokenRepository resetTokenRepository;
    @Autowired EmailVerificationService emailVerificationService;
    @Autowired PasswordResetService passwordResetService;
    @Autowired JwtService jwtService;

    private String email() {
        return "life-" + UUID.randomUUID() + "@orvix-test.dev";
    }

    private User signup(String email) throws Exception {
        mockMvc.perform(post("/api/v1/auth/signup").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SignupRequest(email, PASSWORD, "Ada", "Lovelace"))))
                .andExpect(status().isCreated());
        return userRepository.findByEmail(email).orElseThrow();
    }

    private String verifiedLogin(String email) throws Exception {
        User u = signup(email);
        String token = emailVerificationService.createAndSendVerificationToken(u.getId(), email);
        mockMvc.perform(post("/api/v1/auth/verify-email/" + token)).andExpect(status().isOk());
        return mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, PASSWORD))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
    }

    // ── Verification policy ────────────────────────────────────────────────

    @Test
    void verificationLinkIsStoredHashedAndWorksExactlyOnce() throws Exception {
        String email = email();
        User u = signup(email);
        String raw = emailVerificationService.createAndSendVerificationToken(u.getId(), email);

        assertThat(verificationTokenRepository.findByToken(raw)).isEmpty();                   // never stored raw
        assertThat(verificationTokenRepository.findByToken(TokenHasher.hash(raw))).isPresent(); // digest is

        mockMvc.perform(post("/api/v1/auth/verify-email/" + raw)).andExpect(status().isOk());
        assertThat(userRepository.findById(u.getId()).orElseThrow().isEmailVerified()).isTrue();
        mockMvc.perform(post("/api/v1/auth/verify-email/" + raw)).andExpect(status().isBadRequest());
    }

    @Test
    void expiredVerificationLinkIsRefused() throws Exception {
        String email = email();
        User u = signup(email);
        verificationTokenRepository.deleteAll();
        String raw = TokenHasher.newToken();
        verificationTokenRepository.save(new com.orvix.api.identity.entity.EmailVerificationToken(
                u.getId(), TokenHasher.hash(raw), LocalDateTime.now().minusMinutes(1)));

        mockMvc.perform(post("/api/v1/auth/verify-email/" + raw)).andExpect(status().isBadRequest());
        assertThat(userRepository.findById(u.getId()).orElseThrow().isEmailVerified()).isFalse();
    }

    @Test
    void resendSupersedesThePreviousLinkAndIsThrottledAndNonEnumerating() throws Exception {
        String email = email();
        User u = signup(email);
        String first = emailVerificationService.createAndSendVerificationToken(u.getId(), email);
        String second = emailVerificationService.createAndSendVerificationToken(u.getId(), email);

        mockMvc.perform(post("/api/v1/auth/verify-email/" + first)).andExpect(status().isBadRequest());

        // Throttled: a resend within the cooldown does not issue another link.
        mockMvc.perform(post("/api/v1/auth/resend-verification").contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"" + email + "\"}")).andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/auth/verify-email/" + second)).andExpect(status().isOk());

        // Unknown address: same answer.
        mockMvc.perform(post("/api/v1/auth/resend-verification").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"nobody-" + UUID.randomUUID() + "@orvix-test.dev\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.message").exists());
    }

    @Test
    void unverifiedAccountsGetNoSessionAndExistingTokensDoNotBypassThePolicy() throws Exception {
        String email = email();
        User u = signup(email);

        mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, PASSWORD))))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));
        // Wrong password for an unverified account looks like any wrong password (no state leak).
        mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new LoginRequest(email, "WrongPassw0rd!"))))
                .andExpect(status().isBadRequest());

        // A validly signed access token for an unverified account (e.g. issued before this policy).
        String token = jwtService.generateToken(u);
        mockMvc.perform(get("/api/v1/today").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("EMAIL_NOT_VERIFIED"));
        mockMvc.perform(get("/api/v1/reviews/received").header("Authorization", "Bearer " + token))
                .andExpect(status().isForbidden());
    }

    // ── Token storage and refresh ──────────────────────────────────────────

    @Test
    void refreshTokensAreStoredHashedRotateAndReuseRevokesTheFamily() throws Exception {
        String email = email();
        var login = objectMapper.readTree(verifiedLogin(email));
        String access = login.get("token").asText();
        String refresh = login.get("refreshToken").asText();
        UUID userId = userRepository.findByEmail(email).orElseThrow().getId();

        assertThat(refreshTokenRepository.findByToken(refresh)).isEmpty();
        assertThat(refreshTokenRepository.findByToken(TokenHasher.hash(refresh))).isPresent();

        var rotated = objectMapper.readTree(mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(refresh))))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        String newRefresh = rotated.get("refreshToken").asText();

        // Simulate the old token being replayed later (outside the concurrent-refresh grace window).
        RefreshToken old = refreshTokenRepository.findByToken(TokenHasher.hash(refresh)).orElseThrow();
        old.setRotatedAt(LocalDateTime.now().minusMinutes(5));
        refreshTokenRepository.save(old);
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(refresh))))
                .andExpect(status().isBadRequest());

        // Theft response: the newest refresh token and every access token are dead too.
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(newRefresh))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/v1/today").header("Authorization", "Bearer " + access))
                .andExpect(status().isUnauthorized());
        assertThat(userRepository.findById(userId).orElseThrow().getTokenVersion()).isGreaterThanOrEqualTo(1);
    }

    @Test
    void logoutRevokesTheRefreshTokenWithoutNeedingAnAccessToken() throws Exception {
        var login = objectMapper.readTree(verifiedLogin(email()));
        String refresh = login.get("refreshToken").asText();

        mockMvc.perform(post("/api/v1/auth/logout").contentType(MediaType.APPLICATION_JSON)
                .content(objectMapper.writeValueAsString(new RefreshTokenRequest(refresh)))).andExpect(status().isNoContent());
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(refresh))))
                .andExpect(status().isBadRequest());
        // Logging out with nothing is harmless.
        mockMvc.perform(post("/api/v1/auth/logout")).andExpect(status().isNoContent());
    }

    // ── Revocation ─────────────────────────────────────────────────────────

    @Test
    void passwordResetInvalidatesExistingAccessAndRefreshTokens() throws Exception {
        String email = email();
        var login = objectMapper.readTree(verifiedLogin(email));
        String access = login.get("token").asText();
        mockMvc.perform(get("/api/v1/today").header("Authorization", "Bearer " + access)).andExpect(status().isOk());

        User u = userRepository.findByEmail(email).orElseThrow();
        String resetRaw = TokenHasher.newToken();
        resetTokenRepository.save(new com.orvix.api.identity.entity.PasswordResetToken(u.getId(),
                TokenHasher.hash(resetRaw), LocalDateTime.now().plusHours(1)));
        mockMvc.perform(post("/api/v1/auth/password-reset/confirm").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"" + resetRaw + "\",\"newPassword\":\"Changed-Passw0rd\"}")).andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/today").header("Authorization", "Bearer " + access)).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new RefreshTokenRequest(login.get("refreshToken").asText()))))
                .andExpect(status().isBadRequest());
        // The reset link is single-use.
        mockMvc.perform(post("/api/v1/auth/password-reset/confirm").contentType(MediaType.APPLICATION_JSON)
                .content("{\"token\":\"" + resetRaw + "\",\"newPassword\":\"Another-Passw0rd\"}")).andExpect(status().isBadRequest());
    }

    @Test
    void concurrentUseOfOneResetLinkSucceedsExactlyOnce() throws Exception {
        String email = email();
        verifiedLogin(email);
        User u = userRepository.findByEmail(email).orElseThrow();
        String raw = TokenHasher.newToken();
        resetTokenRepository.save(new com.orvix.api.identity.entity.PasswordResetToken(u.getId(),
                TokenHasher.hash(raw), LocalDateTime.now().plusHours(1)));

        Callable<Boolean> attempt = () -> {
            try {
                passwordResetService.confirmPasswordReset(raw, "Raced-Passw0rd" + UUID.randomUUID().toString().substring(0, 4));
                return true;
            } catch (RuntimeException e) {
                return false;
            }
        };
        var pool = Executors.newFixedThreadPool(4);
        List<Future<Boolean>> results = pool.invokeAll(List.of(attempt, attempt, attempt, attempt));
        pool.shutdown();
        long successes = 0;
        for (Future<Boolean> r : results) if (r.get()) successes++;
        assertThat(successes).isEqualTo(1);
    }

    @Test
    void privilegesFollowTheDatabaseRoleNotTheTokenAndRoleChangesRevokeTokens() throws Exception {
        User admin = userRepository.save(new User(UUID.randomUUID(), "admin-" + UUID.randomUUID() + "@t.dev", "h",
                null, null, true, Role.ADMIN, LocalDateTime.now()));
        User other = userRepository.save(new User(UUID.randomUUID(), "other-" + UUID.randomUUID() + "@t.dev", "h",
                null, null, true, Role.ADMIN, LocalDateTime.now()));
        String otherToken = jwtService.generateToken(other);   // claims ADMIN
        mockMvc.perform(get("/api/v1/admin/users").header("Authorization", "Bearer " + otherToken)).andExpect(status().isOk());

        // An admin demotes them: the token issued as ADMIN stops working immediately.
        mockMvc.perform(put("/api/v1/admin/users/" + other.getId() + "/role")
                        .header("Authorization", "Bearer " + jwtService.generateToken(admin))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"ENGINEER\"}"))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/admin/users").header("Authorization", "Bearer " + otherToken)).andExpect(status().isUnauthorized());

        // Even without a version bump, the role claim in a token is not trusted: the DB role is.
        User reloaded = userRepository.findById(other.getId()).orElseThrow();
        String engineerEraToken = jwtService.generateToken(reloaded);  // claims ENGINEER
        reloaded.setRole(Role.ADMIN);
        userRepository.save(reloaded);                                 // DB says ADMIN, same token version
        mockMvc.perform(get("/api/v1/admin/users").header("Authorization", "Bearer " + engineerEraToken)).andExpect(status().isOk());
        reloaded = userRepository.findById(other.getId()).orElseThrow();
        reloaded.setRole(Role.ENGINEER);
        userRepository.save(reloaded);
        mockMvc.perform(get("/api/v1/admin/users").header("Authorization", "Bearer " + engineerEraToken)).andExpect(status().isForbidden());

        // An admin cannot change their own role.
        mockMvc.perform(put("/api/v1/admin/users/" + admin.getId() + "/role")
                        .header("Authorization", "Bearer " + jwtService.generateToken(admin))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"ENGINEER\"}"))
                .andExpect(status().isConflict());
    }
}

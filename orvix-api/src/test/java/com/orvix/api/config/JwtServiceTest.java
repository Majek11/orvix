package com.orvix.api.config;

import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.time.Instant;
import java.util.Date;
import java.util.UUID;

import static org.assertj.core.api.Assertions.*;

/**
 * Unit tests for JWT lifecycle: generation, validation, expiry, tampering.
 */
class JwtServiceTest {

    private JwtService jwtService;

    private static final String SECRET = "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970";

    @BeforeEach
    void setUp() throws Exception {
        jwtService = new JwtService();
        setField("secret", SECRET);
        setField("jwtExpiration", 900000L);      // 15 min
        setField("refreshExpiration", 604800000L); // 7 days
    }

    private void setField(String name, Object value) throws Exception {
        Field f = JwtService.class.getDeclaredField(name);
        f.setAccessible(true);
        f.set(jwtService, value);
    }

    private User testUser() {
        User u = new User();
        u.setId(UUID.randomUUID());
        u.setEmail("engineer@orvix.dev");
        u.setRole(Role.ENGINEER);
        return u;
    }

    @Test
    void shouldGenerateValidToken() {
        User user = testUser();
        String token = jwtService.generateToken(user);

        assertThat(token).isNotBlank();
        assertThat(jwtService.extractUserId(token)).isEqualTo(user.getId().toString());
    }

    @Test
    void shouldIncludeRoleInToken() {
        User user = testUser();
        String token = jwtService.generateToken(user);

        assertThat(jwtService.extractRole(token)).isEqualTo("ENGINEER");
    }

    @Test
    void shouldValidateTokenForCorrectUser() {
        User user = testUser();
        String token = jwtService.generateToken(user);

        assertThat(jwtService.isTokenValid(token, user.getId().toString())).isTrue();
    }

    @Test
    void shouldRejectTokenForWrongUser() {
        User user = testUser();
        String token = jwtService.generateToken(user);

        assertThat(jwtService.isTokenValid(token, UUID.randomUUID().toString())).isFalse();
    }

    @Test
    void shouldGenerateUniqueRefreshTokens() {
        String t1 = jwtService.generateRefreshToken();
        String t2 = jwtService.generateRefreshToken();

        assertThat(t1).isNotEqualTo(t2);
    }

    @Test
    void shouldRejectExpiredToken() throws Exception {
        // Set expiration to 1ms so the token is immediately stale
        setField("jwtExpiration", 1L);
        User user = testUser();
        String token = jwtService.generateToken(user);

        Thread.sleep(10); // ensure expiry

        assertThat(jwtService.isTokenValid(token, user.getId().toString())).isFalse();
    }

    @Test
    void shouldRejectTamperedToken() {
        User user = testUser();
        String token = jwtService.generateToken(user);
        // Tamper with the payload section
        String[] parts = token.split("\\.");
        String tampered = parts[0] + "." + parts[1] + "X" + "." + parts[2];

        assertThatThrownBy(() -> jwtService.isTokenValid(tampered, user.getId().toString()))
                .isInstanceOf(Exception.class);
    }

    @Test
    void shouldRejectMalformedToken() {
        assertThatThrownBy(() -> jwtService.extractUserId("not.a.valid.jwt"))
                .isInstanceOf(Exception.class);
    }

    @Test
    void shouldRejectEmptyToken() {
        assertThatThrownBy(() -> jwtService.extractUserId(""))
                .isInstanceOf(Exception.class);
    }
}

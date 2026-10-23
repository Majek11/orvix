package com.orvix.api.identity.service;

import com.orvix.api.audit.service.AuditService;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.dto.SignupRequest;
import com.orvix.api.identity.dto.SignupResponse;
import com.orvix.api.identity.entity.RefreshToken;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.exception.IdentityException;
import com.orvix.api.identity.repository.RefreshTokenRepository;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.onboarding.repository.EngineerProfileRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class IdentityServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private com.orvix.api.audit.repository.AuditLogRepository auditLogRepository;

    private AuditService auditService;

    private JwtService jwtService;

    private IdentityService identityService;

    private EmailVerificationService emailVerificationService;

    static class StubEmailVerificationService extends EmailVerificationService {
        StubEmailVerificationService() { super(null, null, null); }
        int existingAccountNotices = 0;
        @Override
        public String createAndSendVerificationToken(UUID userId, String email) {
            return "mock-token";
        }
        @Override
        public void notifyExistingAccount(User user) {
            existingAccountNotices++;
        }
    }

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        auditService = new AuditService(auditLogRepository);
        jwtService = new JwtService();
        var secretField = JwtService.class.getDeclaredField("secret");
        secretField.setAccessible(true);
        secretField.set(jwtService, "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970");
        
        var expField = JwtService.class.getDeclaredField("jwtExpiration");
        expField.setAccessible(true);
        expField.set(jwtService, 86400000L);

        var refExpField = JwtService.class.getDeclaredField("refreshExpiration");
        refExpField.setAccessible(true);
        refExpField.set(jwtService, 604800000L);
        
        emailVerificationService = new StubEmailVerificationService();
        identityService = new IdentityService(userRepository, refreshTokenRepository, passwordEncoder, jwtService, auditService, emailVerificationService,
                mock(EngineerProfileRepository.class));
    }

    @Test
    void shouldSignupSuccessfully() {
        SignupRequest request = new SignupRequest("test@example.com", "StrongPassword1!", "John", "Doe");
        when(userRepository.existsByEmail(request.email())).thenReturn(false);
        when(passwordEncoder.encode(request.password())).thenReturn("hashed_password");
        
        when(userRepository.save(any(User.class))).thenAnswer(i -> i.getArguments()[0]);
        when(refreshTokenRepository.save(any(RefreshToken.class))).thenAnswer(i -> i.getArguments()[0]);

        SignupResponse response = identityService.signup(request);

        // No session until the email is verified.
        assertThat(response.token()).isNull();
        assertThat(response.refreshToken()).isNull();
        assertThat(response.emailVerified()).isFalse();
        assertThat(response.firstName()).isEqualTo("John");
        assertThat(response.lastName()).isEqualTo("Doe");
    }

    @Test
    void shouldRejectInvalidEmail() {
        SignupRequest request = new SignupRequest("invalid_email", "StrongPassword1!", "John", "Doe");
        
        assertThatThrownBy(() -> identityService.signup(request))
                .isInstanceOf(IdentityException.class)
                .hasMessage("Invalid email address.");
    }

    @Test
    void shouldRejectWeakPassword() {
        SignupRequest request = new SignupRequest("test@example.com", "weak", "John", "Doe"); // missing upper, number

        assertThatThrownBy(() -> identityService.signup(request))
                .isInstanceOf(IdentityException.class)
                .hasMessage("Password must be 8 to 72 characters long and contain at least one uppercase letter, one lowercase letter, and one number.");
    }

    @Test
    void shouldRejectPasswordLongerThanBcryptLimit() {
        // BCrypt ignores bytes after 72; such passwords are refused instead of silently truncated (CVE-2025-22228 class).
        String tooLong = "Aa1" + "x".repeat(70); // 73 bytes
        SignupRequest request = new SignupRequest("long@example.com", tooLong, "John", "Doe");

        assertThatThrownBy(() -> identityService.signup(request))
                .isInstanceOf(IdentityException.class)
                .hasMessageContaining("8 to 72 characters");
    }

    @Test
    void shouldRejectDuplicateEmail() {
        SignupRequest request = new SignupRequest("duplicate@example.com", "StrongPassword1!", "John", "Doe");
        User existing = new User(UUID.randomUUID(), "duplicate@example.com", "h", "J", "D", true, com.orvix.api.identity.entity.Role.ENGINEER, java.time.LocalDateTime.now());
        when(userRepository.findByEmail("duplicate@example.com")).thenReturn(java.util.Optional.of(existing));

        // Same response as a new signup (no account enumeration); the owner is told by email instead.
        SignupResponse response = identityService.signup(request);
        assertThat(response.token()).isNull();
        assertThat(((StubEmailVerificationService) emailVerificationService).existingAccountNotices).isEqualTo(1);
        org.mockito.Mockito.verify(userRepository, org.mockito.Mockito.never()).save(any(User.class));
    }
}


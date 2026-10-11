package com.orvix.api.identity.service;

import com.orvix.api.identity.entity.PasswordResetToken;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.exception.IdentityException;
import com.orvix.api.identity.repository.PasswordResetTokenRepository;
import com.orvix.api.identity.repository.RefreshTokenRepository;
import com.orvix.api.identity.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class PasswordResetServiceTest {

    private PasswordResetTokenRepository tokenRepository;
    private UserRepository userRepository;
    private RefreshTokenRepository refreshTokenRepository;
    private RecordingEmailSender emailSender;

    /** Hand-written stub: Mockito cannot instrument concrete classes on every supported JDK. */
    static class RecordingEmailSender extends AuthEmailSender {
        UUID userId;
        String to;
        String link;

        RecordingEmailSender() { super(null, "no-reply@example.com", false); }

        @Override
        public void send(UUID userId, String to, String subject, String body, String link) {
            this.userId = userId;
            this.to = to;
            this.link = link;
        }
    }
    private PasswordResetService service;
    private User user;

    @BeforeEach
    void setUp() {
        tokenRepository = mock(PasswordResetTokenRepository.class);
        userRepository = mock(UserRepository.class);
        refreshTokenRepository = mock(RefreshTokenRepository.class);
        emailSender = new RecordingEmailSender();
        PasswordEncoder encoder = mock(PasswordEncoder.class);
        when(encoder.encode(any())).thenReturn("hashed");
        service = new PasswordResetService(tokenRepository, userRepository, encoder, emailSender, refreshTokenRepository);

        user = new User(UUID.randomUUID(), "eng@example.com", "old", "A", "B", true, Role.ENGINEER, LocalDateTime.now());
        when(userRepository.findById(user.getId())).thenReturn(Optional.of(user));
        when(userRepository.findByEmail("eng@example.com")).thenReturn(Optional.of(user));
        when(tokenRepository.findByToken("tok"))
                .thenReturn(Optional.of(new PasswordResetToken(user.getId(), "tok", LocalDateTime.now().plusHours(1))));
    }

    @Test
    void successfulResetRevokesAllRefreshTokens() {
        service.confirmPasswordReset("tok", "NewPassw0rd");
        verify(refreshTokenRepository).deleteByUserId(user.getId());
        verify(userRepository).save(user);
    }

    @Test
    void weakOrMissingPasswordIsRejectedBeforeTouchingTheAccount() {
        assertThatThrownBy(() -> service.confirmPasswordReset("tok", "short")).isInstanceOf(IdentityException.class);
        assertThatThrownBy(() -> service.confirmPasswordReset("tok", null)).isInstanceOf(IdentityException.class);
        verify(userRepository, never()).save(any());
        verify(refreshTokenRepository, never()).deleteByUserId(any());
    }

    @Test
    void resetRequestHandsLinkToEmailSender() {
        service.requestPasswordReset("eng@example.com");
        assertThat(emailSender.userId).isEqualTo(user.getId());
        assertThat(emailSender.to).isEqualTo("eng@example.com");
        assertThat(emailSender.link).contains("/reset-password?token=");
    }
}

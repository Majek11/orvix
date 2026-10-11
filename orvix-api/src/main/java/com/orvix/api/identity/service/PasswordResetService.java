package com.orvix.api.identity.service;

import com.orvix.api.identity.entity.PasswordResetToken;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.exception.IdentityException;
import com.orvix.api.identity.repository.PasswordResetTokenRepository;
import com.orvix.api.identity.repository.RefreshTokenRepository;
import com.orvix.api.identity.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

@Service
public class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);

    private final PasswordResetTokenRepository tokenRepository;
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthEmailSender emailSender;
    private final RefreshTokenRepository refreshTokenRepository;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    public PasswordResetService(PasswordResetTokenRepository tokenRepository,
                                 UserRepository userRepository,
                                 PasswordEncoder passwordEncoder,
                                 AuthEmailSender emailSender,
                                 RefreshTokenRepository refreshTokenRepository) {
        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.emailSender = emailSender;
        this.refreshTokenRepository = refreshTokenRepository;
    }

    @Transactional
    public void requestPasswordReset(String email) {
        Optional<User> userOpt = userRepository.findByEmail(email.trim().toLowerCase());
        if (userOpt.isEmpty()) {
            // Log for debug but do not reveal to caller (prevents email enumeration)
            log.info("Password reset requested for an unknown email address");
            return;
        }

        User user = userOpt.get();
        tokenRepository.deleteByUserId(user.getId());

        String token = UUID.randomUUID().toString();
        PasswordResetToken resetToken = new PasswordResetToken(
                user.getId(),
                token,
                LocalDateTime.now().plusHours(1)
        );

        tokenRepository.save(resetToken);

        String resetLink = frontendUrl + "/reset-password?token=" + token;

        emailSender.send(user.getId(), user.getEmail(), "Reset your Orvix password",
                "A password reset was requested for your Orvix account.\n\nOpen this link to choose a new password (valid for 1 hour):\n\n"
                        + resetLink + "\n\nIf you did not request this, you can ignore this email.",
                resetLink);
    }

    @Transactional
    public void confirmPasswordReset(String token, String newPassword) {
        if (newPassword == null || !IdentityService.PASSWORD_PATTERN.matcher(newPassword).matches()) {
            throw new IdentityException(IdentityService.PASSWORD_POLICY_MESSAGE);
        }

        PasswordResetToken resetToken = tokenRepository.findByToken(token)
                .orElseThrow(() -> new IdentityException("Invalid or expired password reset token."));

        if (resetToken.isUsed()) {
            throw new IdentityException("Password reset token has already been used.");
        }

        if (resetToken.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new IdentityException("Password reset token has expired.");
        }

        User user = userRepository.findById(resetToken.getUserId())
                .orElseThrow(() -> new IdentityException("User not found."));

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        userRepository.save(user);

        resetToken.setUsed(true);
        tokenRepository.save(resetToken);

        // A reset is how a user locks out whoever else has their password: end every existing session.
        refreshTokenRepository.deleteByUserId(user.getId());

        log.info("User [{}] successfully reset password.", user.getId());
    }
}

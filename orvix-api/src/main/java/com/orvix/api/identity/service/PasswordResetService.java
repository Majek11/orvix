package com.orvix.api.identity.service;

import com.orvix.api.identity.entity.PasswordResetToken;
import com.orvix.api.identity.security.TokenHasher;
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

        String token = TokenHasher.newToken();
        PasswordResetToken resetToken = new PasswordResetToken(
                user.getId(),
                TokenHasher.hash(token),   // only the digest is stored
                LocalDateTime.now().plusHours(1)
        );

        tokenRepository.save(resetToken);

        String resetLink = frontendUrl + "/reset-password?token=" + token;

        emailSender.send(user.getId(), user.getEmail(), OrvixEmail.builder("Reset your Orvix password")
                .preheader("Choose a new password for your Orvix account. The link expires in 1 hour.")
                .eyebrow("account security")
                .heading("Reset your password")
                .paragraph("We received a request to reset the password for your Orvix account. "
                        + "Choose a new one with the button below.")
                .action("Choose a new password", resetLink)
                .note("This link expires in 1 hour and works once. Choosing a new password signs you out on your other devices.")
                .footnote("If you didn't request this, you can ignore this email. Your password stays the same.")
                .build());
    }

    @Transactional
    public void confirmPasswordReset(String token, String newPassword) {
        if (!IdentityService.isAcceptablePassword(newPassword)) {
            throw new IdentityException(IdentityService.PASSWORD_POLICY_MESSAGE);
        }

        if (token == null || token.isBlank()) {
            throw new IdentityException("Invalid or expired password reset link.");
        }
        // Single-use, atomically: only one request can consume an unused, unexpired token.
        String digest = TokenHasher.hash(token);
        if (tokenRepository.consume(digest, LocalDateTime.now()) != 1) {
            throw new IdentityException("Invalid or expired password reset link.");
        }
        PasswordResetToken resetToken = tokenRepository.findByToken(digest)
                .orElseThrow(() -> new IdentityException("Invalid or expired password reset link."));

        User user = userRepository.findById(resetToken.getUserId())
                .orElseThrow(() -> new IdentityException("Invalid or expired password reset link."));

        user.setPasswordHash(passwordEncoder.encode(newPassword));
        // The link was delivered to this address, which proves the user controls it. Recorded as a
        // deliberate policy (docs/engineering/SECURITY_REVIEW.md), not a bypass.
        user.setEmailVerified(true);
        // Invalidates every access token issued before the reset (checked on each request).
        user.bumpTokenVersion();
        userRepository.save(user);

        // A reset is how a user locks out whoever else has their password: end every existing session.
        refreshTokenRepository.deleteByUserId(user.getId());

        log.info("User [{}] successfully reset password.", user.getId());
    }
}

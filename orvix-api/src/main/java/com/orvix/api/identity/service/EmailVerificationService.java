package com.orvix.api.identity.service;

import com.orvix.api.identity.entity.EmailVerificationToken;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.exception.IdentityException;
import com.orvix.api.identity.repository.EmailVerificationTokenRepository;
import com.orvix.api.identity.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class EmailVerificationService {

    private static final Logger log = LoggerFactory.getLogger(EmailVerificationService.class);

    private final EmailVerificationTokenRepository tokenRepository;
    private final UserRepository userRepository;
    private final AuthEmailSender emailSender;

    @Value("${app.frontend-url:http://localhost:3000}")
    private String frontendUrl;

    public EmailVerificationService(EmailVerificationTokenRepository tokenRepository, UserRepository userRepository,
                                    AuthEmailSender emailSender) {
        this.tokenRepository = tokenRepository;
        this.userRepository = userRepository;
        this.emailSender = emailSender;
    }

    @Transactional
    public String createAndSendVerificationToken(UUID userId, String email) {
        // Clean up previous tokens for this user
        tokenRepository.deleteByUserId(userId);

        String token = UUID.randomUUID().toString();
        EmailVerificationToken verificationToken = new EmailVerificationToken(
                userId,
                token,
                LocalDateTime.now().plusHours(24)
        );

        tokenRepository.save(verificationToken);

        String verificationLink = frontendUrl + "/verify-email/" + token;

        emailSender.send(userId, email, "Verify your Orvix email",
                "Welcome to Orvix.\n\nConfirm your email address by opening this link (valid for 24 hours):\n\n"
                        + verificationLink + "\n\nIf you did not create an Orvix account, you can ignore this email.",
                verificationLink);

        return token;
    }

    @Transactional
    public void verifyEmail(String token) {
        EmailVerificationToken verificationToken = tokenRepository.findByToken(token)
                .orElseThrow(() -> new IdentityException("Invalid or expired verification token."));

        if (verificationToken.isUsed()) {
            throw new IdentityException("Verification token has already been used.");
        }

        if (verificationToken.getExpiresAt().isBefore(LocalDateTime.now())) {
            throw new IdentityException("Verification token has expired.");
        }

        User user = userRepository.findById(verificationToken.getUserId())
                .orElseThrow(() -> new IdentityException("User not found."));

        user.setEmailVerified(true);
        userRepository.save(user);

        verificationToken.setUsed(true);
        tokenRepository.save(verificationToken);

        log.info("User [{}] successfully verified email.", user.getId());
    }
}

package com.orvix.api.identity.service;

import com.orvix.api.identity.entity.EmailVerificationToken;
import com.orvix.api.identity.security.TokenHasher;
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

    /** Minimum time between two verification emails to the same account. */
    static final java.time.Duration RESEND_COOLDOWN = java.time.Duration.ofSeconds(60);
    static final java.time.Duration TOKEN_LIFETIME = java.time.Duration.ofHours(24);

    /**
     * Issues a new verification link and emails it. Any previous link for the user is deleted, so
     * only the newest one works. Only the SHA-256 digest of the token is stored.
     *
     * @return the raw token (for tests); it is never logged
     */
    @Transactional
    public String createAndSendVerificationToken(UUID userId, String email) {
        tokenRepository.deleteByUserId(userId);

        String token = TokenHasher.newToken();
        tokenRepository.save(new EmailVerificationToken(userId, TokenHasher.hash(token),
                LocalDateTime.now().plus(TOKEN_LIFETIME)));

        String verificationLink = frontendUrl + "/verify-email/" + token;
        emailSender.send(userId, email, OrvixEmail.builder("Verify your Orvix email")
                .preheader("Confirm your email address to start your first engineering challenge.")
                .eyebrow("confirm your email")
                .heading("Welcome to Orvix")
                .paragraph("You're one step away. Confirm that this is your email address, and you can start working "
                        + "through real engineering challenges.")
                .action("Verify email address", verificationLink)
                .note("This link expires in 24 hours and works once.")
                .footnote("You're receiving this because someone signed up for Orvix with this address. "
                        + "If it wasn't you, you can ignore this email.")
                .build());
        return token;
    }

    /** Re-sends a link unless one was sent less than {@link #RESEND_COOLDOWN} ago (inbox-flood protection). */
    @Transactional
    public void resendIfAllowed(UUID userId, String email) {
        boolean recentlySent = tokenRepository.findFirstByUserIdOrderByCreatedAtDesc(userId)
                .map(t -> t.getCreatedAt().isAfter(LocalDateTime.now().minus(RESEND_COOLDOWN)))
                .orElse(false);
        if (recentlySent) {
            log.info("Verification resend for user [{}] skipped: cooldown", userId);
            return;
        }
        createAndSendVerificationToken(userId, email);
    }

    /**
     * Someone tried to sign up with an address that already has an account. The signup response is
     * identical either way; the owner is told by email (unverified accounts get a fresh link).
     */
    @Transactional
    public void notifyExistingAccount(User user) {
        if (!user.isEmailVerified()) {
            resendIfAllowed(user.getId(), user.getEmail());
            return;
        }
        String loginLink = frontendUrl + "/login";
        emailSender.send(user.getId(), user.getEmail(), OrvixEmail.builder("You already have an Orvix account")
                .preheader("Someone tried to sign up again with this address. No new account was created.")
                .eyebrow("account")
                .heading("You already have an account")
                .paragraph("Someone, hopefully you, tried to create a new Orvix account with this email address. "
                        + "You already have one, so no new account was created.")
                .action("Log in to Orvix", loginLink)
                .note("Forgot your password? Use \"Forgot password\" on the login page.")
                .footnote("If this wasn't you, you can ignore this email. Your account hasn't changed.")
                .build());
    }

    /**
     * Verifies an email address. The token is consumed with a single conditional UPDATE (unused and
     * unexpired), so it cannot be replayed, even by two concurrent requests.
     */
    @Transactional
    public void verifyEmail(String token) {
        if (token == null || token.isBlank()) {
            throw new IdentityException("Invalid or expired verification link.");
        }
        String digest = TokenHasher.hash(token);
        if (tokenRepository.consume(digest, LocalDateTime.now()) != 1) {
            throw new IdentityException("Invalid or expired verification link.");
        }
        EmailVerificationToken verificationToken = tokenRepository.findByToken(digest)
                .orElseThrow(() -> new IdentityException("Invalid or expired verification link."));
        User user = userRepository.findById(verificationToken.getUserId())
                .orElseThrow(() -> new IdentityException("Invalid or expired verification link."));

        user.setEmailVerified(true);
        userRepository.save(user);
        log.info("User [{}] successfully verified email.", user.getId());
    }
}

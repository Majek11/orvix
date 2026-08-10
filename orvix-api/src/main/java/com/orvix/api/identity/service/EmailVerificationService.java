package com.orvix.api.identity.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.UUID;

/**
 * Email Verification Service — feature-flagged stub.
 *
 * Activating this in production:
 * 1. Set features.email-verification.enabled=true in application.yml
 * 2. Implement EmailVerificationTokenRepository (table: email_verification_tokens)
 * 3. Implement email delivery via JavaMailSender or SMTP provider
 * 4. Add `verified` boolean column to users table (V14 migration)
 * 5. Wire into IdentityController:
 *    POST /api/v1/auth/verify-email (send link)
 *    GET  /api/v1/auth/verify-email/{token} (confirm)
 * 6. Optionally enforce email verification before allowing full platform access
 *    by adding a check in JwtAuthenticationFilter or a dedicated guard.
 *
 * No major refactoring required — architecture is already prepared.
 */
@Service
public class EmailVerificationService {

    private static final Logger log = LoggerFactory.getLogger(EmailVerificationService.class);

    @Value("${features.email-verification.enabled:false}")
    private boolean enabled;

    /**
     * Send a verification email to the given address.
     * When disabled: logs and returns silently.
     */
    public void sendVerificationEmail(UUID userId, String email) {
        if (!enabled) {
            log.debug("Email verification is disabled. Skipping for user {}.", userId);
            return;
        }
        // TODO: generate token, persist to email_verification_tokens, send email
        throw new UnsupportedOperationException("Email verification feature not yet activated.");
    }

    /**
     * Verify an email address using the provided token.
     */
    public void verifyEmail(String token) {
        if (!enabled) {
            log.warn("Email verification confirmation attempted but feature is disabled.");
            return;
        }
        // TODO: validate token, mark user as verified
        throw new UnsupportedOperationException("Email verification feature not yet activated.");
    }
}

package com.orvix.api.identity.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.UUID;

/**
 * Password Reset Service — feature-flagged stub.
 *
 * Activating this in production:
 * 1. Set features.password-reset.enabled=true in application.yml
 * 2. Implement PasswordResetTokenRepository (table: password_reset_tokens)
 * 3. Implement email delivery via JavaMailSender or an SMTP provider
 * 4. Wire into IdentityController: POST /api/v1/auth/password-reset/request
 *    and POST /api/v1/auth/password-reset/confirm
 *
 * The architecture is intentionally ready — no major refactoring required.
 */
@Service
public class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);

    @Value("${features.password-reset.enabled:false}")
    private boolean enabled;

    /**
     * Request a password reset link for the given email.
     * When enabled: generates a time-limited token and sends it via email.
     * When disabled: logs a warning and returns silently (avoid email enumeration).
     */
    public void requestPasswordReset(String email) {
        if (!enabled) {
            log.warn("Password reset requested for {} but feature is disabled.", email);
            return;
        }
        // TODO: generate token, persist to password_reset_tokens, send email
        throw new UnsupportedOperationException("Password reset feature not yet activated.");
    }

    /**
     * Confirm a password reset using the provided token and new password.
     */
    public void confirmPasswordReset(String token, String newPassword) {
        if (!enabled) {
            log.warn("Password reset confirmation attempted but feature is disabled.");
            return;
        }
        // TODO: validate token, check expiry, update password hash, revoke all refresh tokens
        throw new UnsupportedOperationException("Password reset feature not yet activated.");
    }
}

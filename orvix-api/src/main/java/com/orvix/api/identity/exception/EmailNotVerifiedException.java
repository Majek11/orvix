package com.orvix.api.identity.exception;

/**
 * The account exists and the credentials are correct, but the email address is not verified, so
 * normal access is refused. Mapped to 403 with code EMAIL_NOT_VERIFIED. Only thrown after the
 * password (or provider identity) has been checked, so it does not reveal account state to strangers.
 */
public class EmailNotVerifiedException extends RuntimeException {
    public EmailNotVerifiedException() {
        super("Verify your email address to continue. Check your inbox for the verification link.");
    }
}

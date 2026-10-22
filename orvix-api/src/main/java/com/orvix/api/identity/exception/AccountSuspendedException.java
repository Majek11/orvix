package com.orvix.api.identity.exception;

/** The account was suspended by an administrator: no new sessions (403, code ACCOUNT_SUSPENDED). */
public class AccountSuspendedException extends RuntimeException {
    public AccountSuspendedException() {
        super("This account has been suspended. Contact support if you think this is a mistake.");
    }
}

package com.orvix.api.mentor.provider;

/** The mentor could not answer: switched off, misconfigured, or the model provider failed. */
public class MentorUnavailableException extends RuntimeException {
    public MentorUnavailableException(String message) {
        super(message);
    }

    public MentorUnavailableException(String message, Throwable cause) {
        super(message, cause);
    }
}

package com.orvix.api.mentorship.service;

/**
 * The media provider is not configured, or a call to it failed. The message is safe to show to a
 * user: it never contains credentials or the provider's raw response body.
 */
public class MeetProviderException extends RuntimeException {

    public MeetProviderException(String message) {
        super(message);
    }

    public MeetProviderException(String message, Throwable cause) {
        super(message, cause);
    }
}

package com.orvix.api.exception;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.time.LocalDateTime;

/**
 * @param code optional machine-readable reason the frontend can act on (e.g. EMAIL_NOT_VERIFIED);
 *             omitted from the JSON when null
 */
@JsonInclude(JsonInclude.Include.NON_NULL)
public record StandardErrorResponse(
    int status,
    String error,
    String message,
    String path,
    LocalDateTime timestamp,
    String code
) {
    public StandardErrorResponse(int status, String error, String message, String path) {
        this(status, error, message, path, LocalDateTime.now(), null);
    }

    public StandardErrorResponse(int status, String error, String message, String path, LocalDateTime timestamp) {
        this(status, error, message, path, timestamp, null);
    }
}

package com.orvix.api.exception;

import java.time.LocalDateTime;

public record StandardErrorResponse(
    int status,
    String error,
    String message,
    String path,
    LocalDateTime timestamp
) {
    public StandardErrorResponse(int status, String error, String message, String path) {
        this(status, error, message, path, LocalDateTime.now());
    }
}

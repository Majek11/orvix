package com.orvix.api.starter;

import org.springframework.http.HttpStatus;

/** A starter-repository failure the web app reacts to by code (e.g. GITHUB_RECONNECT shows a reconnect button). */
public class StarterException extends RuntimeException {

    private final HttpStatus status;
    private final String code;

    public StarterException(HttpStatus status, String code, String message) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }
}

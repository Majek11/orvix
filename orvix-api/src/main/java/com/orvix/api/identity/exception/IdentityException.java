package com.orvix.api.identity.exception;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.ResponseStatus;

@ResponseStatus(HttpStatus.BAD_REQUEST)
public class IdentityException extends RuntimeException {
    public IdentityException(String message) {
        super(message);
    }
}

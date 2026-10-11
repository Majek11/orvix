package com.orvix.api.identity.dto;

public record SignupRequest(
        String email,
        String password,
        String firstName,
        String lastName
) {
}


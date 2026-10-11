package com.orvix.api.identity.dto;

public record SignupResponse(
        String token,
        String refreshToken,
        boolean emailVerified,
        String firstName,
        String lastName
) {
}


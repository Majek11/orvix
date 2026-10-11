package com.orvix.api.identity.dto;

public record LoginResponse(
        String token,
        String refreshToken,
        boolean emailVerified,
        String firstName,
        String lastName
) {
}


package com.orvix.api.github.dto;

public record GitHubOAuthUrlResponse(
    String authorizeUrl,
    String state
) {}

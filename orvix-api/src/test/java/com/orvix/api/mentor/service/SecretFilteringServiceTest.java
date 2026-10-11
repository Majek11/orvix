package com.orvix.api.mentor.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

class SecretFilteringServiceTest {

    private final SecretFilteringService service = new SecretFilteringService();

    @Test
    void redactsGitHubTokensAndApiKeys() {
        String input = "My github token is ghp_123456789012345678901234567890123456 and openai key is sk-12345678901234567890123456789012.";
        String result = service.sanitize(input);

        assertFalse(result.contains("ghp_123456789012345678901234567890123456"));
        assertFalse(result.contains("sk-12345678901234567890123456789012"));
        assertTrue(result.contains("[REDACTED_SECRET]"));
    }

    @Test
    void redactsBearerTokens() {
        String input = "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9";
        String result = service.sanitize(input);

        assertFalse(result.contains("eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9"));
        assertTrue(result.contains("[REDACTED_SECRET]"));
    }
}

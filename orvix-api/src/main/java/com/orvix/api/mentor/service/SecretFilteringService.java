package com.orvix.api.mentor.service;

import org.springframework.stereotype.Service;

import java.util.regex.Pattern;

@Service
public class SecretFilteringService {

    private static final Pattern PATTERNS = Pattern.compile(
            "(?i)(" +
            "ghp_[a-zA-Z0-9]{36}" +
            "|sk-[a-zA-Z0-9]{32,}" +
            "|Bearer\\s+[a-zA-Z0-9\\._\\-]+(?=\\s|$)" +
            "|password\\s*=\\s*['\"][^'\"]+['\"]" +
            "|secret\\s*=\\s*['\"][^'\"]+['\"]" +
            "|BEGIN\\s+PRIVATE\\s+KEY" +
            "|aws_secret_access_key" +
            ")",
            Pattern.CASE_INSENSITIVE
    );

    public String sanitize(String input) {
        if (input == null || input.isBlank()) {
            return input;
        }
        return PATTERNS.matcher(input).replaceAll("[REDACTED_SECRET]");
    }
}

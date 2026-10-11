package com.orvix.api.mentor.provider;

public record CompletionRequest(
    String systemPrompt,
    String userPrompt,
    int maxTokens,
    double temperature
) {}

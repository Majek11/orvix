package com.orvix.api.mentor.provider;

import java.util.List;

public record CompletionResponse(
    String rawOutput,
    String responseType, // QUESTION, HINT, EXPLANATION, CHALLENGE, CLARIFICATION, SUMMARY
    String content,
    List<String> followUpQuestions
) {}

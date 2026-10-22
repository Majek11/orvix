package com.orvix.api.mentor.provider;

/**
 * The mentor's reply. {@code responseType} is one of QUESTION, HINT, EXPLANATION, CHALLENGE,
 * CLARIFICATION, SUMMARY.
 */
public record CompletionResponse(
    String responseType,
    String content,
    Usage usage
) {
    /** Tokens billed for this reply, as the provider reported them. */
    public record Usage(String model, long inputTokens, long outputTokens, long cacheReadTokens, long cacheWriteTokens) {
        public static Usage none(String model) {
            return new Usage(model, 0, 0, 0, 0);
        }
    }
}

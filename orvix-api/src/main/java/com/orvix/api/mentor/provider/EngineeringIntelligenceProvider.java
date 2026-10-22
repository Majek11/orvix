package com.orvix.api.mentor.provider;

/**
 * The model behind the AI mentor. Selected by {@code orvix.mentor.provider}: "none" (the mentor
 * reports that it is unavailable), "mock" (scripted replies, for local development and tests) or
 * "claude" (Anthropic's Claude API).
 */
public interface EngineeringIntelligenceProvider {

    /** @throws MentorUnavailableException if the provider is off or the model could not answer */
    CompletionResponse generateCompletion(CompletionRequest request);

    String providerName();

    /** False when no model is configured, so the API can say so instead of failing per request. */
    default boolean isAvailable() {
        return true;
    }

    /** Read-only check that the provider accepts our credentials (admin integration page). */
    default void checkConnection() {
    }
}

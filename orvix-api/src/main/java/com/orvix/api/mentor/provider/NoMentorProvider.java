package com.orvix.api.mentor.provider;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Default in production until a model is configured: the mentor says it is unavailable. */
@Component
@ConditionalOnProperty(name = "orvix.mentor.provider", havingValue = "none", matchIfMissing = true)
public class NoMentorProvider implements EngineeringIntelligenceProvider {

    @Override
    public CompletionResponse generateCompletion(CompletionRequest request) {
        throw new MentorUnavailableException("The AI mentor isn't switched on yet.");
    }

    @Override
    public String providerName() {
        return "none";
    }

    @Override
    public boolean isAvailable() {
        return false;
    }
}

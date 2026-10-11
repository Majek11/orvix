package com.orvix.api.mentor.provider;

public interface EngineeringIntelligenceProvider {
    CompletionResponse generateCompletion(CompletionRequest request);
}

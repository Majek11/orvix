package com.orvix.api.identity.dto;

public record JourneyResponse(
    String name,
    String nextExperience,
    String estimatedTime,
    boolean hasCompletedFirstExperience
) {}

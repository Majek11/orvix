package com.orvix.api.simulation.onboarding.dto;

public record OnboardingResultResponse(
    String companyName,
    String role,
    String teamName,
    String sprintTitle,
    String brandColor,
    String tagline
) {}

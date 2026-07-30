package com.orvix.api.simulation.onboarding.dto;

import java.util.List;

public record OnboardingRequest(
    List<String> technologies,
    List<String> interests,
    List<String> industries,
    String experienceLevel
) {}

package com.orvix.api.identity.dto;

import java.util.UUID;

/**
 * The signed-in user, for the web app's navigation (which tools to show) and its onboarding gate:
 * engineers who have not finished onboarding are sent there before the rest of the app.
 */
public record MeResponse(UUID id, String email, String firstName, String lastName, String role, boolean emailVerified,
                         boolean onboardingCompleted) {}

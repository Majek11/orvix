package com.orvix.api.identity.dto;

import java.util.UUID;

/** The signed-in user, for the web app's navigation (which tools to show). */
public record MeResponse(UUID id, String email, String firstName, String lastName, String role, boolean emailVerified) {}

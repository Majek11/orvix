package com.orvix.api.incident.dto;

import jakarta.validation.constraints.NotBlank;

public record ResolveIncidentRequest(
        @NotBlank(message = "Resolution confirmation details are required")
        String resolutionNotes
) {}

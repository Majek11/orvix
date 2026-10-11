package com.orvix.api.incident.dto;

import jakarta.validation.constraints.NotBlank;

public record CreateHypothesisRequest(
        @NotBlank(message = "Hypothesis statement is required")
        String statement,
        String evidenceReference
) {}

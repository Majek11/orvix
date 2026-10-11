package com.orvix.api.incident.dto;

import jakarta.validation.constraints.NotBlank;

public record SubmitPostmortemRequest(
        @NotBlank(message = "Incident summary is required")
        String summary,

        @NotBlank(message = "Impact summary is required")
        String impactSummary,

        @NotBlank(message = "Timeline summary is required")
        String timelineSummary,

        @NotBlank(message = "Root cause summary is required")
        String rootCauseSummary,

        @NotBlank(message = "Mitigation summary is required")
        String mitigationSummary,

        String followUpActions
) {}

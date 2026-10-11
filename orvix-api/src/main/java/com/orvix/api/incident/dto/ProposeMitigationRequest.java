package com.orvix.api.incident.dto;

import jakarta.validation.constraints.NotBlank;

public record ProposeMitigationRequest(
        @NotBlank(message = "Root cause explanation is required")
        String identifiedRootCause,

        @NotBlank(message = "Mitigation proposal is required")
        String mitigationAction
) {}

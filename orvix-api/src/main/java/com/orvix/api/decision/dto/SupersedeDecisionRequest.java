package com.orvix.api.decision.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.UUID;

public record SupersedeDecisionRequest(
        @NotBlank String reason,
        UUID newDecisionId      // optional, can be set later
) {}

package com.orvix.api.decision.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ReviewDecisionRequest(
        @NotNull String outcome,  // QUESTION | CONCERN | APPROVED | CLARIFICATION_REQUESTED | REJECTED
        @NotBlank String comment
) {}

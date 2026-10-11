package com.orvix.api.outcome.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.UUID;

public record SubmitFollowUpRequest(
        @NotBlank String rationale,
        @NotBlank String proposedChange,
        UUID supersedeDecisionId
) {}

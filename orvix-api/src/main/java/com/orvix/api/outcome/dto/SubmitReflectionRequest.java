package com.orvix.api.outcome.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record SubmitReflectionRequest(
        @NotBlank String whatWentAsExpected,
        @NotBlank String whatSurprisedYou,
        @NotBlank String wrongAssumption,
        @NotBlank String underestimatedTradeOff,
        @NotNull String wouldDecideSame,   // YES | NO | PARTIALLY
        @NotBlank String whatWouldChange
) {}

package com.orvix.api.decision.dto;

import jakarta.validation.constraints.NotBlank;
import java.util.List;
import java.util.UUID;

public record ProposeDecisionRequest(
        @NotBlank String title,
        @NotBlank String context,
        @NotBlank String problem,
        @NotBlank String decision,
        @NotBlank String rationale,
        String tradeOffs,
        String risks,
        String consequences,
        UUID teamId,
        List<AlternativeInput> alternatives
) {
    public record AlternativeInput(
            @NotBlank String name,
            @NotBlank String description,
            String pros,
            String cons,
            String reasonRejected
    ) {}
}

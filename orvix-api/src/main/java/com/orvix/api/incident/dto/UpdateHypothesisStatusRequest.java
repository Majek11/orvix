package com.orvix.api.incident.dto;

import com.orvix.api.incident.entity.HypothesisStatus;
import jakarta.validation.constraints.NotNull;

public record UpdateHypothesisStatusRequest(
        @NotNull(message = "Hypothesis status is required")
        HypothesisStatus status
) {}

package com.orvix.api.engineering.review.dto;

import com.orvix.api.engineering.review.entity.DimensionStatus;
import com.orvix.api.engineering.review.entity.ReviewDimension;
import jakarta.validation.constraints.NotNull;

public record ReviewDimensionRequest(
    @NotNull ReviewDimension dimension,
    @NotNull DimensionStatus status,
    String notes
) {}

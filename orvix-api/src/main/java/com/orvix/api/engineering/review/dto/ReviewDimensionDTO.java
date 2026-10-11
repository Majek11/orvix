package com.orvix.api.engineering.review.dto;

import com.orvix.api.engineering.review.entity.DimensionStatus;
import com.orvix.api.engineering.review.entity.ReviewDimension;

public record ReviewDimensionDTO(
    ReviewDimension dimension,
    DimensionStatus status,
    String notes
) {}

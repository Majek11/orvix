package com.orvix.api.engineering.review.dto;

import jakarta.validation.constraints.NotBlank;

public record ReviewFileCommentRequest(
    @NotBlank String filePath,
    String lineRange,
    String concern,
    String question,
    String suggestion
) {}

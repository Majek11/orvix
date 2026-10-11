package com.orvix.api.engineering.review.dto;

import java.util.UUID;

public record ReviewFileCommentDTO(
    UUID id,
    String filePath,
    String lineRange,
    String concern,
    String question,
    String suggestion
) {}

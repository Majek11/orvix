package com.orvix.api.review.dto;

import java.util.UUID;
import java.time.LocalDateTime;

public record ReceivedReviewResponse(
    UUID reviewId,
    String experienceTitle,
    String submissionContent,
    String feedback,
    LocalDateTime reviewedAt
) {}

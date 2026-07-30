package com.orvix.api.review.dto;

import java.util.UUID;
import java.time.LocalDateTime;

public record PendingReviewResponse(
    UUID submissionId,
    String experienceTitle,
    String experiencePrompt,
    String submissionContent,
    LocalDateTime submittedAt
) {}

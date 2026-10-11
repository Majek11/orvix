package com.orvix.api.engineering.review.dto;

import com.orvix.api.engineering.review.entity.ReviewDecision;
import com.orvix.api.engineering.review.entity.ReviewerType;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record EngineeringReviewDTO(
    UUID id,
    UUID workRepositoryLinkId,
    UUID githubPullRequestId,
    UUID reviewerId,
    ReviewerType reviewerType,
    String reviewerName,
    Integer iterationNumber,
    ReviewDecision decision,
    String overallAssessment,
    List<String> strengths,
    List<String> concerns,
    List<String> questions,
    List<String> suggestions,
    List<String> requiredChanges,
    List<String> optionalImprovements,
    List<ReviewDimensionDTO> dimensions,
    List<ReviewFileCommentDTO> fileComments,
    OffsetDateTime createdAt
) {}

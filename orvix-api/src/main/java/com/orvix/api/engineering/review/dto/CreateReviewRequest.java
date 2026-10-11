package com.orvix.api.engineering.review.dto;

import com.orvix.api.engineering.review.entity.ReviewDecision;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.util.List;

public record CreateReviewRequest(
    @NotBlank String overallAssessment,
    List<String> strengths,
    List<String> concerns,
    List<String> questions,
    List<String> suggestions,
    List<String> requiredChanges,
    List<String> optionalImprovements,
    @NotNull ReviewDecision decision,
    List<ReviewDimensionRequest> dimensions,
    List<ReviewFileCommentRequest> fileComments,
    List<ReviewCompetencyEvaluationRequest> competencyEvaluations
) {
    public CreateReviewRequest(
        String overallAssessment,
        List<String> strengths,
        List<String> concerns,
        List<String> questions,
        List<String> suggestions,
        List<String> requiredChanges,
        List<String> optionalImprovements,
        ReviewDecision decision,
        List<ReviewDimensionRequest> dimensions,
        List<ReviewFileCommentRequest> fileComments
    ) {
        this(overallAssessment, strengths, concerns, questions, suggestions, requiredChanges, optionalImprovements, decision, dimensions, fileComments, null);
    }
}

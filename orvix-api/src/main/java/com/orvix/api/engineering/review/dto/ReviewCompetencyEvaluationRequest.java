package com.orvix.api.engineering.review.dto;

import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record ReviewCompetencyEvaluationRequest(
    @NotBlank String competencyKey,
    @NotNull CompetencyAssessmentLevel assessmentLevel,
    @NotBlank String observation
) {}

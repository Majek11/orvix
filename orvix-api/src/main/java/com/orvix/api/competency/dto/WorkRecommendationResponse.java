package com.orvix.api.competency.dto;

import java.util.List;

public record WorkRecommendationResponse(
    List<RecommendedWorkItemDTO> recommendations,
    String primaryTargetCompetencyKey,
    String rationaleSummary
) {}

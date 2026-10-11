package com.orvix.api.competency.dto;

import java.util.UUID;

public record RecommendedWorkItemDTO(
    UUID assignmentId,
    String title,
    String description,
    String category,
    String difficulty,
    int estimatedMinutes,
    String targetCompetencyKey,
    String targetCompetencyName,
    String rationale
) {}

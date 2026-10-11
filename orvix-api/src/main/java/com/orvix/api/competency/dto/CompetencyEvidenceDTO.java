package com.orvix.api.competency.dto;

import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import java.time.OffsetDateTime;
import java.util.UUID;

public record CompetencyEvidenceDTO(
    UUID id,
    UUID competencyId,
    String competencyKey,
    String competencyName,
    CompetencyAssessmentLevel assessmentLevel,
    String observation,
    String source,
    UUID reviewId,
    UUID workAssignmentId,
    OffsetDateTime createdAt
) {}

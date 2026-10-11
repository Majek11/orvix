package com.orvix.api.competency.dto;

import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import java.time.OffsetDateTime;
import java.util.List;

public record CompetencyProfileItemDTO(
    String key,
    String name,
    String category,
    String description,
    CompetencyAssessmentLevel currentLevel,
    int evidenceCount,
    OffsetDateTime lastEvaluatedAt,
    List<CompetencyEvidenceDTO> recentEvidence
) {}

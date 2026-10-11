package com.orvix.api.competency.dto;

import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import java.util.List;

public record DevelopmentAreaItem(
    String competencyKey,
    String competencyName,
    CompetencyAssessmentLevel currentLevel,
    String reason,
    List<String> recentObservations
) {}

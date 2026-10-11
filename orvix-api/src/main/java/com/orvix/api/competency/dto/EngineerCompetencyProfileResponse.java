package com.orvix.api.competency.dto;

import java.util.List;
import java.util.UUID;

public record EngineerCompetencyProfileResponse(
    UUID userId,
    String progressionTitle,
    String progressionLevelKey,
    List<CompetencyProfileItemDTO> demonstratedStrengths,
    List<CompetencyProfileItemDTO> developmentAreas,
    List<CompetencyProfileItemDTO> allCompetencies,
    int totalEvidenceCount
) {}

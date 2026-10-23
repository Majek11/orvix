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
    int totalEvidenceCount,
    // The company and role onboarding enrolled the engineer in; null before onboarding.
    String companyName,
    String companyRole
) {}

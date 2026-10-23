package com.orvix.api.company.dto;

import java.util.List;
import java.util.UUID;

public record CompanyHomeDTO(
    UUID id,
    String name,
    String industry,
    String description,
    String mission,
    String engineeringCulture,
    String technicalPhilosophy,
    TeamSummaryDTO myTeam,
    List<InitiativeSummaryDTO> activeInitiatives,
    List<String> engineeringConstraints,
    List<HistoryEventDTO> history,
    CompanyBrandDTO brand
) {}

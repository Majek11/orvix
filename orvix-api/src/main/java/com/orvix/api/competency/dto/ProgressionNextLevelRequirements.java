package com.orvix.api.competency.dto;

import java.util.List;

public record ProgressionNextLevelRequirements(
    String nextLevelKey,
    String nextLevelTitle,
    int requiredCapableCompetencies,
    int currentCapableCompetencies,
    int requiredTotalEvidence,
    int currentTotalEvidence,
    List<String> pendingCompetenciesToDemonstrate
) {}

package com.orvix.api.competency.dto;

import java.time.OffsetDateTime;

public record ProgressionStatusResponse(
    String currentLevelKey,
    String currentTitle,
    String description,
    int rankOrder,
    OffsetDateTime achievedAt,
    ProgressionNextLevelRequirements nextLevelRequirements
) {}

package com.orvix.api.company.dto;

import java.util.UUID;

public record TeamSummaryDTO(
    UUID id,
    String name,
    String description,
    String responsibilities,
    String currentInitiative
) {}

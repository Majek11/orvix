package com.orvix.api.company.dto;

import java.util.List;
import java.util.UUID;

public record ProductOverviewDTO(
    UUID id,
    String name,
    String description,
    String businessPurpose,
    String targetUsers,
    String technicalContext,
    String architectureOverview,
    List<String> constraints
) {}

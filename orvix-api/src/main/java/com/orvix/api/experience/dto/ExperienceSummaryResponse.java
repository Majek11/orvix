package com.orvix.api.experience.dto;

import java.util.UUID;

public record ExperienceSummaryResponse(
    UUID id,
    String title,
    boolean completed
) {}

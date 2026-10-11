package com.orvix.api.company.dto;

import java.util.UUID;

public record InitiativeSummaryDTO(
    UUID id,
    String title,
    String description,
    String status
) {}

package com.orvix.api.timeline.dto;

import java.util.UUID;
import java.time.LocalDateTime;

public record TimelineResponse(
    UUID id,
    String eventType,
    String title,
    String description,
    LocalDateTime createdAt
) {}

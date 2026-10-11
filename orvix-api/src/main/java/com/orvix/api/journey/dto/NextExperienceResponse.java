package com.orvix.api.journey.dto;

import java.util.List;
import java.util.UUID;

/**
 * Slim response for GET /api/v1/engineer/journey/next
 * Used by the dashboard card and record page summary.
 */
public record NextExperienceResponse(
        UUID recommendationId,
        String scenarioSlug,
        String title,
        String type,
        String complexity,
        String context,
        String whyExplanation,
        List<String> targetCompetencies,
        String competencyFocus,
        String industry,
        boolean isExisting  // true if reusing an existing PENDING recommendation
) {}

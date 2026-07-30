package com.orvix.api.experience.dto;

import java.util.UUID;

public record ExperienceDetailsResponse(
    UUID id,
    String title,
    String prompt,
    boolean completed,
    String submittedContent
) {}

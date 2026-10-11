package com.orvix.api.mentorship.dto;

import java.util.List;
import java.util.UUID;

public record BookingContextResponse(
        UUID mentorId,
        UUID mentorUserId,
        String mentorName,
        String headline,
        String company,
        String calendlyUrl,
        boolean canBook,
        List<String> topics,
        ActiveExperienceDTO activeExperience
) {
    public record ActiveExperienceDTO(
            UUID id,
            String title,
            String context
    ) {}
}

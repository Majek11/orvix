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
        /** Price per session in kobo, or null when sessions with this mentor are free. */
        Long sessionPriceMinor,
        List<String> topics,
        ActiveExperienceDTO activeExperience
) {
    public record ActiveExperienceDTO(
            UUID id,
            String title,
            String context
    ) {}
}

package com.orvix.api.mentorship.dto;

import com.orvix.api.mentorship.entity.HumanMentorProfile;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

public record HumanMentorResponse(
        UUID id,
        UUID userId,
        String mentorName,
        String headline,
        String bio,
        String company,
        String role,
        Integer yearsExperience,
        Boolean isPublished,
        Boolean schedulingConnected,
        String calendlyUrl,
        List<String> expertise,
        Boolean canBook,
        OffsetDateTime createdAt,
        /** PENDING, APPROVED, REJECTED or SUSPENDED (curated mentors). */
        String approvalStatus,
        /** The administrator's note, only in the owner's own view. */
        String reviewNote,
        /** Price per session in kobo, or null when sessions are free. */
        Long sessionPriceMinor
) {
    public static HumanMentorResponse from(HumanMentorProfile profile, String name) {
        return from(profile, name, false);
    }

    public static HumanMentorResponse from(HumanMentorProfile profile, String name, boolean forOwner) {
        return from(profile, name, forOwner, profile.canAcceptBookings());
    }

    /** @param canBook whether engineers can book now (a paid mentor also needs a payout account) */
    public static HumanMentorResponse from(HumanMentorProfile profile, String name, boolean forOwner, boolean canBook) {
        List<String> topics = profile.getExpertiseList().stream()
                .map(e -> e.getTopic())
                .collect(Collectors.toList());

        return new HumanMentorResponse(
                profile.getId(),
                profile.getUserId(),
                name,
                profile.getHeadline(),
                profile.getBio(),
                profile.getCompany(),
                profile.getRole(),
                profile.getYearsExperience(),
                profile.getPublished(),
                profile.getSchedulingConnected(),
                profile.getCalendlyUrl(),
                topics,
                canBook,
                profile.getCreatedAt(),
                profile.getApprovalStatus().name(),
                forOwner ? profile.getReviewNote() : null,
                profile.getSessionPriceMinor()
        );
    }
}

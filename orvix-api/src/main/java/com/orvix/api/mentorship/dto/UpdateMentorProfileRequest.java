package com.orvix.api.mentorship.dto;

import java.util.List;

public record UpdateMentorProfileRequest(
        String headline,
        String bio,
        String company,
        String role,
        Integer yearsExperience,
        Boolean isPublished,
        List<String> topics,
        /** Whole naira per session; 0 makes sessions free; null leaves the price unchanged. */
        Long sessionPriceNaira
) {
    /** Without a price change. */
    public UpdateMentorProfileRequest(String headline, String bio, String company, String role, Integer yearsExperience,
                                      Boolean isPublished, List<String> topics) {
        this(headline, bio, company, role, yearsExperience, isPublished, topics, null);
    }
}

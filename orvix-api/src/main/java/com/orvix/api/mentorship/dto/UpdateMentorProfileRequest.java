package com.orvix.api.mentorship.dto;

import java.util.List;

public record UpdateMentorProfileRequest(
        String headline,
        String bio,
        String company,
        String role,
        Integer yearsExperience,
        Boolean isPublished,
        List<String> topics
) {}

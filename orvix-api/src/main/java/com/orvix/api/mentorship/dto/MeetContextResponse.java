package com.orvix.api.mentorship.dto;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record MeetContextResponse(
        UUID sessionId,
        String topic,
        String topicLabel,
        String sessionContext,
        CompanyContextDTO company,
        TrackContextDTO track,
        SprintContextDTO sprint,
        ExperienceContextDTO experience,
        SubmissionContextDTO submission,
        List<ReviewContextDTO> reviews
) {
    public record CompanyContextDTO(
            String id,
            String name,
            String industry,
            String architectureSummary
    ) {}

    public record TrackContextDTO(
            String name,
            String level,
            String focus
    ) {}

    public record SprintContextDTO(
            String name,
            String objective
    ) {}

    public record ExperienceContextDTO(
            UUID id,
            String title,
            String complexity,
            String context,
            String whyExplanation,
            List<String> requirements
    ) {}

    public record SubmissionContextDTO(
            UUID id,
            String status,
            String language,
            String content,
            LocalDateTime createdAt
    ) {}

    public record ReviewContextDTO(
            UUID id,
            String reviewerName,
            String reviewerRole,
            String decision,
            String overallAssessment,
            OffsetDateTime createdAt
    ) {}
}

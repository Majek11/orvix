package com.orvix.api.mentorship.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record SessionWorkspaceResponse(
        UUID id,
        UUID sessionId,
        String sharedNotes,
        String nextSteps,
        Long version,
        OffsetDateTime updatedAt,
        List<DiscussionPointDTO> discussionPoints,
        List<TechnicalDecisionDTO> technicalDecisions,
        List<ActionItemDTO> actionItems,
        ParticipantInfoDTO engineerInfo,
        ParticipantInfoDTO mentorInfo
) {
    public record DiscussionPointDTO(
            UUID id,
            String content,
            UUID createdBy,
            String createdByName,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt
    ) {}

    public record TechnicalDecisionDTO(
            UUID id,
            String title,
            String description,
            UUID createdBy,
            String createdByName,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt
    ) {}

    public record ActionItemDTO(
            UUID id,
            String title,
            String description,
            UUID assigneeId,
            String assigneeName,
            String status,
            UUID createdBy,
            String createdByName,
            OffsetDateTime completedAt,
            OffsetDateTime createdAt,
            OffsetDateTime updatedAt
    ) {}

    public record ParticipantInfoDTO(
            UUID userId,
            String name,
            String role
    ) {}
}

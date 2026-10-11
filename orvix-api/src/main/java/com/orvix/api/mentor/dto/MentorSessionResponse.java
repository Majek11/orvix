package com.orvix.api.mentor.dto;

import com.orvix.api.mentor.entity.MentorMode;
import com.orvix.api.mentor.entity.MentorSession;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

public record MentorSessionResponse(
    UUID id,
    UUID assignmentId,
    UUID companyId,
    UUID productId,
    MentorMode mode,
    int currentHintLevel,
    LocalDateTime createdAt,
    List<MentorMessageDTO> messages
) {
    public static MentorSessionResponse fromEntity(MentorSession session, List<MentorMessageDTO> messages) {
        return new MentorSessionResponse(
            session.getId(),
            session.getAssignmentId(),
            session.getCompanyId(),
            session.getProductId(),
            session.getMode(),
            session.getCurrentHintLevel(),
            session.getCreatedAt(),
            messages
        );
    }
}

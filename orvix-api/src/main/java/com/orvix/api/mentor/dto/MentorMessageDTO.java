package com.orvix.api.mentor.dto;

import com.orvix.api.mentor.entity.MentorMessage;
import com.orvix.api.mentor.entity.MentorResponseType;

import java.time.LocalDateTime;
import java.util.UUID;

public record MentorMessageDTO(
    UUID id,
    String sender,
    MentorResponseType responseType,
    String content,
    Integer hintLevel,
    LocalDateTime createdAt
) {
    public static MentorMessageDTO fromEntity(MentorMessage msg) {
        return new MentorMessageDTO(
            msg.getId(),
            msg.getSender(),
            msg.getResponseType(),
            msg.getContent(),
            msg.getHintLevel(),
            msg.getCreatedAt()
        );
    }
}

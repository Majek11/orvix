package com.orvix.api.mentor.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "mentor_messages")
public class MentorMessage {

    @Id
    private UUID id;

    @Column(name = "session_id", nullable = false)
    private UUID sessionId;

    @Column(nullable = false)
    private String sender; // ENGINEER, MENTOR

    @Enumerated(EnumType.STRING)
    @Column(name = "response_type")
    private MentorResponseType responseType;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "hint_level")
    private Integer hintLevel;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    public MentorMessage() {}

    public MentorMessage(UUID id, UUID sessionId, String sender, MentorResponseType responseType, String content, Integer hintLevel) {
        this.id = id;
        this.sessionId = sessionId;
        this.sender = sender;
        this.responseType = responseType;
        this.content = content;
        this.hintLevel = hintLevel;
        this.createdAt = LocalDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getSessionId() { return sessionId; }
    public String getSender() { return sender; }
    public MentorResponseType getResponseType() { return responseType; }
    public String getContent() { return content; }
    public Integer getHintLevel() { return hintLevel; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}

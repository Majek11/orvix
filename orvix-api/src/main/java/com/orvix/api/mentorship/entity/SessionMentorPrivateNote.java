package com.orvix.api.mentorship.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "session_mentor_private_notes")
public class SessionMentorPrivateNote {

    @Id
    private UUID id;

    @Column(name = "session_id", nullable = false, unique = true)
    private UUID sessionId;

    @Column(name = "mentor_id", nullable = false)
    private UUID mentorId;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public SessionMentorPrivateNote() {}

    public SessionMentorPrivateNote(UUID sessionId, UUID mentorId, String notes) {
        this.id = UUID.randomUUID();
        this.sessionId = sessionId;
        this.mentorId = mentorId;
        this.notes = notes;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getSessionId() { return sessionId; }
    public UUID getMentorId() { return mentorId; }
    public String getNotes() { return notes; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    public void setNotes(String notes) {
        this.notes = notes;
        this.updatedAt = OffsetDateTime.now();
    }
}

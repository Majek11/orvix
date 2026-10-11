package com.orvix.api.mentorship.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "session_workspaces")
public class SessionWorkspace {

    @Id
    private UUID id;

    @Column(name = "session_id", nullable = false, unique = true)
    private UUID sessionId;

    @Column(name = "shared_notes", columnDefinition = "TEXT")
    private String sharedNotes;

    @Column(name = "next_steps", columnDefinition = "TEXT")
    private String nextSteps;

    @Version
    @Column(nullable = false)
    private Long version = 1L;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public SessionWorkspace() {}

    public SessionWorkspace(UUID sessionId) {
        this.id = UUID.randomUUID();
        this.sessionId = sessionId;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getSessionId() { return sessionId; }
    public String getSharedNotes() { return sharedNotes; }
    public String getNextSteps() { return nextSteps; }
    public Long getVersion() { return version; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    public void setSharedNotes(String sharedNotes) {
        this.sharedNotes = sharedNotes;
        this.updatedAt = OffsetDateTime.now();
    }

    public void setNextSteps(String nextSteps) {
        this.nextSteps = nextSteps;
        this.updatedAt = OffsetDateTime.now();
    }

    public void setUpdatedAt(OffsetDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}

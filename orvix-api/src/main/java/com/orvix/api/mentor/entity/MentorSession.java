package com.orvix.api.mentor.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;

@Entity
@Table(name = "mentor_sessions")
public class MentorSession {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "assignment_id", nullable = false)
    private UUID assignmentId;

    @Column(name = "company_id", nullable = false)
    private UUID companyId;

    @Column(name = "product_id")
    private UUID productId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private MentorMode mode;

    @Column(name = "current_hint_level", nullable = false)
    private int currentHintLevel = 0;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    public MentorSession() {}

    public MentorSession(UUID id, UUID userId, UUID assignmentId, UUID companyId, UUID productId, MentorMode mode) {
        this.id = id;
        this.userId = userId;
        this.assignmentId = assignmentId;
        this.companyId = companyId;
        this.productId = productId;
        this.mode = mode;
        this.currentHintLevel = 0;
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getAssignmentId() { return assignmentId; }
    public UUID getCompanyId() { return companyId; }
    public UUID getProductId() { return productId; }
    public MentorMode getMode() { return mode; }
    public int getCurrentHintLevel() { return currentHintLevel; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }

    public void setCurrentHintLevel(int currentHintLevel) {
        this.currentHintLevel = currentHintLevel;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}

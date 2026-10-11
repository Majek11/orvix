package com.orvix.api.competency.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "engineer_progressions")
public class EngineerProgression {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Column(name = "current_level_key", nullable = false)
    private String currentLevelKey;

    @Column(name = "achieved_at")
    private OffsetDateTime achievedAt;

    public EngineerProgression() {}

    public EngineerProgression(UUID id, UUID userId, String currentLevelKey) {
        this.id = id != null ? id : UUID.randomUUID();
        this.userId = userId;
        this.currentLevelKey = currentLevelKey;
        this.achievedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }

    public String getCurrentLevelKey() { return currentLevelKey; }
    public void setCurrentLevelKey(String currentLevelKey) { this.currentLevelKey = currentLevelKey; }

    public OffsetDateTime getAchievedAt() { return achievedAt; }
    public void setAchievedAt(OffsetDateTime achievedAt) { this.achievedAt = achievedAt; }
}

package com.orvix.api.competency.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "engineer_competency_profiles", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"user_id", "competency_id"})
})
public class EngineerCompetencyProfile {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "competency_id", nullable = false)
    private UUID competencyId;

    @Enumerated(EnumType.STRING)
    @Column(name = "current_level", nullable = false)
    private CompetencyAssessmentLevel currentLevel;

    @Column(name = "evidence_count", nullable = false)
    private int evidenceCount;

    @Column(name = "last_evaluated_at")
    private OffsetDateTime lastEvaluatedAt;

    public EngineerCompetencyProfile() {}

    public EngineerCompetencyProfile(UUID id, UUID userId, UUID competencyId,
                                     CompetencyAssessmentLevel currentLevel, int evidenceCount) {
        this.id = id != null ? id : UUID.randomUUID();
        this.userId = userId;
        this.competencyId = competencyId;
        this.currentLevel = currentLevel != null ? currentLevel : CompetencyAssessmentLevel.NOT_OBSERVED;
        this.evidenceCount = evidenceCount;
        this.lastEvaluatedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }

    public UUID getCompetencyId() { return competencyId; }
    public void setCompetencyId(UUID competencyId) { this.competencyId = competencyId; }

    public CompetencyAssessmentLevel getCurrentLevel() { return currentLevel; }
    public void setCurrentLevel(CompetencyAssessmentLevel currentLevel) { this.currentLevel = currentLevel; }

    public int getEvidenceCount() { return evidenceCount; }
    public void setEvidenceCount(int evidenceCount) { this.evidenceCount = evidenceCount; }

    public OffsetDateTime getLastEvaluatedAt() { return lastEvaluatedAt; }
    public void setLastEvaluatedAt(OffsetDateTime lastEvaluatedAt) { this.lastEvaluatedAt = lastEvaluatedAt; }
}

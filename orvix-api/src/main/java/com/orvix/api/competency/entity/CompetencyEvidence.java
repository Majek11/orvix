package com.orvix.api.competency.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "competency_evidence")
public class CompetencyEvidence {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "competency_id", nullable = false)
    private UUID competencyId;

    @Column(name = "review_id")
    private UUID reviewId;

    @Column(name = "work_assignment_id")
    private UUID workAssignmentId;

    @Enumerated(EnumType.STRING)
    @Column(name = "assessment_level", nullable = false)
    private CompetencyAssessmentLevel assessmentLevel;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String observation;

    @Column(nullable = false)
    private String source;

    @Column(name = "created_at")
    private OffsetDateTime createdAt;

    public CompetencyEvidence() {}

    public CompetencyEvidence(UUID id, UUID userId, UUID competencyId, UUID reviewId,
                              UUID workAssignmentId, CompetencyAssessmentLevel assessmentLevel,
                              String observation, String source) {
        this.id = id != null ? id : UUID.randomUUID();
        this.userId = userId;
        this.competencyId = competencyId;
        this.reviewId = reviewId;
        this.workAssignmentId = workAssignmentId;
        this.assessmentLevel = assessmentLevel;
        this.observation = observation;
        this.source = source != null ? source : "REVIEW";
        this.createdAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }

    public UUID getCompetencyId() { return competencyId; }
    public void setCompetencyId(UUID competencyId) { this.competencyId = competencyId; }

    public UUID getReviewId() { return reviewId; }
    public void setReviewId(UUID reviewId) { this.reviewId = reviewId; }

    public UUID getWorkAssignmentId() { return workAssignmentId; }
    public void setWorkAssignmentId(UUID workAssignmentId) { this.workAssignmentId = workAssignmentId; }

    public CompetencyAssessmentLevel getAssessmentLevel() { return assessmentLevel; }
    public void setAssessmentLevel(CompetencyAssessmentLevel assessmentLevel) { this.assessmentLevel = assessmentLevel; }

    public String getObservation() { return observation; }
    public void setObservation(String observation) { this.observation = observation; }

    public String getSource() { return source; }
    public void setSource(String source) { this.source = source; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}

package com.orvix.api.outcome.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "engineering_outcomes")
public class EngineeringOutcome {
    @Id private UUID id;
    @Column(name = "user_id", nullable = false) private UUID userId;
    @Column(name = "decision_id", nullable = false) private UUID decisionId;
    @Column(name = "outcome_scenario_id", nullable = false) private UUID outcomeScenarioId;
    @Column(name = "company_id") private UUID companyId;
    @Column(name = "team_id") private UUID teamId;
    @Column(nullable = false) private String status; // PENDING | AVAILABLE | REFLECTING | COMPLETE
    @Column(name = "observed_metrics", columnDefinition = "TEXT") private String observedMetrics;
    @Column(name = "overall_state") private String overallState;
    @Column(name = "created_at", nullable = false) private OffsetDateTime createdAt;
    @Column(name = "revealed_at") private OffsetDateTime revealedAt;
    @Column(name = "completed_at") private OffsetDateTime completedAt;

    public EngineeringOutcome() {}

    public EngineeringOutcome(UUID userId, UUID decisionId, UUID outcomeScenarioId,
                               UUID companyId, UUID teamId) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.decisionId = decisionId;
        this.outcomeScenarioId = outcomeScenarioId;
        this.companyId = companyId;
        this.teamId = teamId;
        this.status = "AVAILABLE";
        this.createdAt = OffsetDateTime.now();
        this.revealedAt = OffsetDateTime.now();
    }

    @Column(name = "follow_up_note", columnDefinition = "TEXT") private String followUpNote;
    @Column(name = "follow_up_decision_id") private UUID followUpDecisionId;

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getDecisionId() { return decisionId; }
    public UUID getOutcomeScenarioId() { return outcomeScenarioId; }
    public UUID getCompanyId() { return companyId; }
    public UUID getTeamId() { return teamId; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getObservedMetrics() { return observedMetrics; }
    public void setObservedMetrics(String observedMetrics) { this.observedMetrics = observedMetrics; }
    public String getOverallState() { return overallState; }
    public void setOverallState(String overallState) { this.overallState = overallState; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getRevealedAt() { return revealedAt; }
    public OffsetDateTime getCompletedAt() { return completedAt; }
    public void setCompletedAt(OffsetDateTime completedAt) { this.completedAt = completedAt; }
    public String getFollowUpNote() { return followUpNote; }
    public void setFollowUpNote(String followUpNote) { this.followUpNote = followUpNote; }
    public UUID getFollowUpDecisionId() { return followUpDecisionId; }
    public void setFollowUpDecisionId(UUID followUpDecisionId) { this.followUpDecisionId = followUpDecisionId; }
}

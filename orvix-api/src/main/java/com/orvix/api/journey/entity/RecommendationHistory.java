package com.orvix.api.journey.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "recommendation_history")
public class RecommendationHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "scenario_id", nullable = false)
    private UUID scenarioId;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String reason;

    @Column(name = "competency_focus")
    private String competencyFocus;

    @Column(nullable = false)
    private String status; // PENDING | STARTED | COMPLETED | SKIPPED

    @Column(name = "recommended_at", nullable = false)
    private OffsetDateTime recommendedAt;

    @Column(name = "acted_at")
    private OffsetDateTime actedAt;

    public RecommendationHistory() {}

    public RecommendationHistory(UUID userId, UUID scenarioId, String reason, String competencyFocus) {
        this.userId = userId;
        this.scenarioId = scenarioId;
        this.reason = reason;
        this.competencyFocus = competencyFocus;
        this.status = "PENDING";
        this.recommendedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getScenarioId() { return scenarioId; }
    public String getReason() { return reason; }
    public String getCompetencyFocus() { return competencyFocus; }
    public String getStatus() { return status; }
    public OffsetDateTime getRecommendedAt() { return recommendedAt; }
    public OffsetDateTime getActedAt() { return actedAt; }

    public void setStatus(String status) { this.status = status; }
    public void setActedAt(OffsetDateTime actedAt) { this.actedAt = actedAt; }
}

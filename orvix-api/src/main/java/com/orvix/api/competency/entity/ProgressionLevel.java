package com.orvix.api.competency.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "progression_levels")
public class ProgressionLevel {

    @Id
    private UUID id;

    @Column(name = "level_key", nullable = false, unique = true)
    private String levelKey;

    @Column(nullable = false)
    private String title;

    @Column(name = "rank_order", nullable = false, unique = true)
    private int rankOrder;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "min_capable_competencies", nullable = false)
    private int minCapableCompetencies;

    @Column(name = "min_total_evidence", nullable = false)
    private int minTotalEvidence;

    @Column(name = "created_at")
    private OffsetDateTime createdAt;

    public ProgressionLevel() {}

    public ProgressionLevel(UUID id, String levelKey, String title, int rankOrder,
                             String description, int minCapableCompetencies, int minTotalEvidence) {
        this.id = id != null ? id : UUID.randomUUID();
        this.levelKey = levelKey;
        this.title = title;
        this.rankOrder = rankOrder;
        this.description = description;
        this.minCapableCompetencies = minCapableCompetencies;
        this.minTotalEvidence = minTotalEvidence;
        this.createdAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getLevelKey() { return levelKey; }
    public void setLevelKey(String levelKey) { this.levelKey = levelKey; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public int getRankOrder() { return rankOrder; }
    public void setRankOrder(int rankOrder) { this.rankOrder = rankOrder; }

    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }

    public int getMinCapableCompetencies() { return minCapableCompetencies; }
    public void setMinCapableCompetencies(int minCapableCompetencies) { this.minCapableCompetencies = minCapableCompetencies; }

    public int getMinTotalEvidence() { return minTotalEvidence; }
    public void setMinTotalEvidence(int minTotalEvidence) { this.minTotalEvidence = minTotalEvidence; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}

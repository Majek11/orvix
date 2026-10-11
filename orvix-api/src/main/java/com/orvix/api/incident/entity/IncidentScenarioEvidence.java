package com.orvix.api.incident.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "incident_scenario_evidence")
public class IncidentScenarioEvidence {

    @Id
    private UUID id;

    @Column(name = "scenario_id", nullable = false)
    private UUID scenarioId;

    @Enumerated(EnumType.STRING)
    @Column(name = "evidence_type", nullable = false)
    private EvidenceType evidenceType;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    public IncidentScenarioEvidence() {}

    public IncidentScenarioEvidence(UUID id, UUID scenarioId, EvidenceType evidenceType,
                                    String title, String content, int sortOrder) {
        this.id = id != null ? id : UUID.randomUUID();
        this.scenarioId = scenarioId;
        this.evidenceType = evidenceType;
        this.title = title;
        this.content = content;
        this.sortOrder = sortOrder;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getScenarioId() { return scenarioId; }
    public void setScenarioId(UUID scenarioId) { this.scenarioId = scenarioId; }

    public EvidenceType getEvidenceType() { return evidenceType; }
    public void setEvidenceType(EvidenceType evidenceType) { this.evidenceType = evidenceType; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getContent() { return content; }
    public void setContent(String content) { this.content = content; }

    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
}

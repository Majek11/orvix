package com.orvix.api.incident.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "incident_hypotheses")
public class IncidentHypothesis {

    @Id
    private UUID id;

    @Column(name = "incident_id", nullable = false)
    private UUID incidentId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String statement;

    @Column(name = "evidence_reference", columnDefinition = "TEXT")
    private String evidenceReference;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private HypothesisStatus status;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    public IncidentHypothesis() {}

    public IncidentHypothesis(UUID id, UUID incidentId, UUID userId, String statement,
                              String evidenceReference, HypothesisStatus status) {
        this.id = id != null ? id : UUID.randomUUID();
        this.incidentId = incidentId;
        this.userId = userId;
        this.statement = statement;
        this.evidenceReference = evidenceReference;
        this.status = status != null ? status : HypothesisStatus.PROPOSED;
        this.createdAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getIncidentId() { return incidentId; }
    public void setIncidentId(UUID incidentId) { this.incidentId = incidentId; }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }

    public String getStatement() { return statement; }
    public void setStatement(String statement) { this.statement = statement; }

    public String getEvidenceReference() { return evidenceReference; }
    public void setEvidenceReference(String evidenceReference) { this.evidenceReference = evidenceReference; }

    public HypothesisStatus getStatus() { return status; }
    public void setStatus(HypothesisStatus status) { this.status = status; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}

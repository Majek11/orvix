package com.orvix.api.incident.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "incident_scenarios")
public class IncidentScenario {

    @Id
    private UUID id;

    @Column(name = "company_id", nullable = false)
    private UUID companyId;

    @Column(name = "product_id")
    private UUID productId;

    @Column(nullable = false)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(name = "incident_type", nullable = false)
    private IncidentType incidentType;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private IncidentSeverity severity;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String symptoms;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String impact;

    @Column(name = "expected_root_cause", nullable = false, columnDefinition = "TEXT")
    private String expectedRootCause;

    @Column(name = "valid_mitigation", nullable = false, columnDefinition = "TEXT")
    private String validMitigation;

    @Column(name = "permanent_fix_assignment_id")
    private UUID permanentFixAssignmentId;

    @Column(name = "learning_objectives", columnDefinition = "TEXT")
    private String learningObjectives;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    /** DRAFT, PUBLISHED or ARCHIVED (V44). Engineers can only start PUBLISHED incidents. */
    private String publication = "PUBLISHED";

    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;

    public String getPublication() { return publication; }
    public void setPublication(String publication) { this.publication = publication; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }

    public IncidentScenario() {}

    public IncidentScenario(UUID id, UUID companyId, UUID productId, String title,
                            IncidentType incidentType, IncidentSeverity severity,
                            String symptoms, String impact, String expectedRootCause,
                            String validMitigation, UUID permanentFixAssignmentId,
                            String learningObjectives) {
        this.id = id != null ? id : UUID.randomUUID();
        this.companyId = companyId;
        this.productId = productId;
        this.title = title;
        this.incidentType = incidentType;
        this.severity = severity;
        this.symptoms = symptoms;
        this.impact = impact;
        this.expectedRootCause = expectedRootCause;
        this.validMitigation = validMitigation;
        this.permanentFixAssignmentId = permanentFixAssignmentId;
        this.learningObjectives = learningObjectives;
        this.createdAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getCompanyId() { return companyId; }
    public void setCompanyId(UUID companyId) { this.companyId = companyId; }

    public UUID getProductId() { return productId; }
    public void setProductId(UUID productId) { this.productId = productId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public IncidentType getIncidentType() { return incidentType; }
    public void setIncidentType(IncidentType incidentType) { this.incidentType = incidentType; }

    public IncidentSeverity getSeverity() { return severity; }
    public void setSeverity(IncidentSeverity severity) { this.severity = severity; }

    public String getSymptoms() { return symptoms; }
    public void setSymptoms(String symptoms) { this.symptoms = symptoms; }

    public String getImpact() { return impact; }
    public void setImpact(String impact) { this.impact = impact; }

    public String getExpectedRootCause() { return expectedRootCause; }
    public void setExpectedRootCause(String expectedRootCause) { this.expectedRootCause = expectedRootCause; }

    public String getValidMitigation() { return validMitigation; }
    public void setValidMitigation(String validMitigation) { this.validMitigation = validMitigation; }

    public UUID getPermanentFixAssignmentId() { return permanentFixAssignmentId; }
    public void setPermanentFixAssignmentId(UUID permanentFixAssignmentId) { this.permanentFixAssignmentId = permanentFixAssignmentId; }

    public String getLearningObjectives() { return learningObjectives; }
    public void setLearningObjectives(String learningObjectives) { this.learningObjectives = learningObjectives; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}

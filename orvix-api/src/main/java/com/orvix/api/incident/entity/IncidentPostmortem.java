package com.orvix.api.incident.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "incident_postmortems")
public class IncidentPostmortem {

    @Id
    private UUID id;

    @Column(name = "incident_id", nullable = false)
    private UUID incidentId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String summary;

    @Column(name = "impact_summary", nullable = false, columnDefinition = "TEXT")
    private String impactSummary;

    @Column(name = "timeline_summary", nullable = false, columnDefinition = "TEXT")
    private String timelineSummary;

    @Column(name = "root_cause_summary", nullable = false, columnDefinition = "TEXT")
    private String rootCauseSummary;

    @Column(name = "mitigation_summary", nullable = false, columnDefinition = "TEXT")
    private String mitigationSummary;

    @Column(name = "follow_up_actions", columnDefinition = "TEXT")
    private String followUpActions;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    public IncidentPostmortem() {}

    public IncidentPostmortem(UUID id, UUID incidentId, UUID userId, String summary,
                              String impactSummary, String timelineSummary,
                              String rootCauseSummary, String mitigationSummary,
                              String followUpActions) {
        this.id = id != null ? id : UUID.randomUUID();
        this.incidentId = incidentId;
        this.userId = userId;
        this.summary = summary;
        this.impactSummary = impactSummary;
        this.timelineSummary = timelineSummary;
        this.rootCauseSummary = rootCauseSummary;
        this.mitigationSummary = mitigationSummary;
        this.followUpActions = followUpActions;
        this.createdAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getIncidentId() { return incidentId; }
    public void setIncidentId(UUID incidentId) { this.incidentId = incidentId; }

    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }

    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }

    public String getImpactSummary() { return impactSummary; }
    public void setImpactSummary(String impactSummary) { this.impactSummary = impactSummary; }

    public String getTimelineSummary() { return timelineSummary; }
    public void setTimelineSummary(String timelineSummary) { this.timelineSummary = timelineSummary; }

    public String getRootCauseSummary() { return rootCauseSummary; }
    public void setRootCauseSummary(String rootCauseSummary) { this.rootCauseSummary = rootCauseSummary; }

    public String getMitigationSummary() { return mitigationSummary; }
    public void setMitigationSummary(String mitigationSummary) { this.mitigationSummary = mitigationSummary; }

    public String getFollowUpActions() { return followUpActions; }
    public void setFollowUpActions(String followUpActions) { this.followUpActions = followUpActions; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}

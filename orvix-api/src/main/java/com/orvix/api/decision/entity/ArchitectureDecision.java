package com.orvix.api.decision.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "architecture_decisions")
public class ArchitectureDecision {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "scenario_id", nullable = false)
    private UUID scenarioId;

    @Column(name = "company_id")
    private UUID companyId;

    @Column(name = "team_id")
    private UUID teamId;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String context;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String problem;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String decision;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String rationale;

    @Column(name = "trade_offs", columnDefinition = "TEXT")
    private String tradeOffs;

    @Column(columnDefinition = "TEXT")
    private String risks;

    @Column(columnDefinition = "TEXT")
    private String consequences;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private DecisionStatus status = DecisionStatus.PROPOSED;

    @Column(name = "superseded_by")
    private UUID supersededBy;

    @Column(name = "adr_number")
    private Integer adrNumber;

    @Column(name = "submitted_at", nullable = false)
    private OffsetDateTime submittedAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    @Column(name = "resolved_at")
    private OffsetDateTime resolvedAt;

    public ArchitectureDecision() {}

    public ArchitectureDecision(UUID userId, UUID scenarioId, UUID companyId, UUID teamId,
                                 String title, String context, String problem,
                                 String decision, String rationale, String tradeOffs,
                                 String risks, String consequences) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.scenarioId = scenarioId;
        this.companyId = companyId;
        this.teamId = teamId;
        this.title = title;
        this.context = context;
        this.problem = problem;
        this.decision = decision;
        this.rationale = rationale;
        this.tradeOffs = tradeOffs;
        this.risks = risks;
        this.consequences = consequences;
        this.status = DecisionStatus.PROPOSED;
        this.submittedAt = OffsetDateTime.now();
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getUserId() { return userId; }
    public void setUserId(UUID userId) { this.userId = userId; }
    public UUID getScenarioId() { return scenarioId; }
    public void setScenarioId(UUID scenarioId) { this.scenarioId = scenarioId; }
    public UUID getCompanyId() { return companyId; }
    public void setCompanyId(UUID companyId) { this.companyId = companyId; }
    public UUID getTeamId() { return teamId; }
    public void setTeamId(UUID teamId) { this.teamId = teamId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getContext() { return context; }
    public void setContext(String context) { this.context = context; }
    public String getProblem() { return problem; }
    public void setProblem(String problem) { this.problem = problem; }
    public String getDecision() { return decision; }
    public void setDecision(String decision) { this.decision = decision; }
    public String getRationale() { return rationale; }
    public void setRationale(String rationale) { this.rationale = rationale; }
    public String getTradeOffs() { return tradeOffs; }
    public void setTradeOffs(String tradeOffs) { this.tradeOffs = tradeOffs; }
    public String getRisks() { return risks; }
    public void setRisks(String risks) { this.risks = risks; }
    public String getConsequences() { return consequences; }
    public void setConsequences(String consequences) { this.consequences = consequences; }
    public DecisionStatus getStatus() { return status; }
    public void setStatus(DecisionStatus status) { this.status = status; }
    public UUID getSupersedesBy() { return supersededBy; }
    public void setSupersedesBy(UUID supersededBy) { this.supersededBy = supersededBy; }
    public Integer getAdrNumber() { return adrNumber; }
    public void setAdrNumber(Integer adrNumber) { this.adrNumber = adrNumber; }
    public OffsetDateTime getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(OffsetDateTime submittedAt) { this.submittedAt = submittedAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
    public OffsetDateTime getResolvedAt() { return resolvedAt; }
    public void setResolvedAt(OffsetDateTime resolvedAt) { this.resolvedAt = resolvedAt; }
}

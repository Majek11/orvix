package com.orvix.api.decision.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "decision_scenarios")
public class DecisionScenario {

    @Id
    private UUID id;

    @Column(name = "company_id")
    private UUID companyId;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String category;

    @Column(name = "business_context", nullable = false, columnDefinition = "TEXT")
    private String businessContext;

    @Column(name = "engineering_context", nullable = false, columnDefinition = "TEXT")
    private String engineeringContext;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String problem;

    @Column(name = "current_architecture", columnDefinition = "TEXT")
    private String currentArchitecture;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String constraints;

    @Column(name = "available_evidence", columnDefinition = "TEXT")
    private String availableEvidence;

    @Column(name = "decision_options", columnDefinition = "TEXT")
    private String decisionOptions;

    @Column(name = "affected_systems")
    private String affectedSystems;

    @Column(name = "relevant_competencies")
    private String relevantCompetencies;

    @Column(nullable = false)
    private String difficulty;

    @Column
    private String industry;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    /** DRAFT, PUBLISHED or ARCHIVED (V44). Engineers only list and propose on PUBLISHED scenarios. */
    private String publication = "PUBLISHED";

    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;

    public String getPublication() { return publication; }
    public void setPublication(String publication) { this.publication = publication; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }

    public DecisionScenario() {}

    // Getters & Setters
    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getCompanyId() { return companyId; }
    public void setCompanyId(UUID companyId) { this.companyId = companyId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public String getBusinessContext() { return businessContext; }
    public void setBusinessContext(String businessContext) { this.businessContext = businessContext; }

    public String getEngineeringContext() { return engineeringContext; }
    public void setEngineeringContext(String engineeringContext) { this.engineeringContext = engineeringContext; }

    public String getProblem() { return problem; }
    public void setProblem(String problem) { this.problem = problem; }

    public String getCurrentArchitecture() { return currentArchitecture; }
    public void setCurrentArchitecture(String currentArchitecture) { this.currentArchitecture = currentArchitecture; }

    public String getConstraints() { return constraints; }
    public void setConstraints(String constraints) { this.constraints = constraints; }

    public String getAvailableEvidence() { return availableEvidence; }
    public void setAvailableEvidence(String availableEvidence) { this.availableEvidence = availableEvidence; }

    public String getDecisionOptions() { return decisionOptions; }
    public void setDecisionOptions(String decisionOptions) { this.decisionOptions = decisionOptions; }

    public String getAffectedSystems() { return affectedSystems; }
    public void setAffectedSystems(String affectedSystems) { this.affectedSystems = affectedSystems; }

    public String getRelevantCompetencies() { return relevantCompetencies; }
    public void setRelevantCompetencies(String relevantCompetencies) { this.relevantCompetencies = relevantCompetencies; }

    public String getDifficulty() { return difficulty; }
    public void setDifficulty(String difficulty) { this.difficulty = difficulty; }

    public String getIndustry() { return industry; }
    public void setIndustry(String industry) { this.industry = industry; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}

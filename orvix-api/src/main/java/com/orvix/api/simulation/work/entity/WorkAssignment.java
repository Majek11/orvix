package com.orvix.api.simulation.work.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.UUID;
import java.util.List;

@Entity
@Table(name = "work_assignments")
public class WorkAssignment {
    @Id
    private UUID id;
    @Column(name = "category_id")
    private UUID categoryId;
    @Column(name = "sprint_id")
    private UUID sprintId;
    @Column(name = "repository_id")
    private UUID repositoryId;
    
    private String title;
    private String description;
    @Column(name = "business_context")
    private String businessContext;
    @Column(name = "engineering_context")
    private String engineeringContext;
    private String requirements;
    @Column(name = "estimated_minutes")
    private Integer estimatedMinutes;
    private String difficulty;
    private String status;
    /** DRAFT, PUBLISHED or ARCHIVED; engineers are only ever assigned PUBLISHED tickets. */
    private String publication;
    /** Order in which a company's tickets are handed out (lowest first). */
    private Integer sequence;
    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public WorkAssignment() {}

    /** A new ticket written in the admin content editor; it starts as a draft. */
    public static WorkAssignment draft() {
        WorkAssignment w = new WorkAssignment();
        w.id = UUID.randomUUID();
        w.status = "AVAILABLE";
        w.publication = "DRAFT";
        return w;
    }

    public void edit(UUID categoryId, UUID sprintId, UUID repositoryId, String title, String description,
                     String businessContext, String engineeringContext, String requirements,
                     Integer estimatedMinutes, String difficulty, Integer sequence) {
        this.categoryId = categoryId;
        this.sprintId = sprintId;
        this.repositoryId = repositoryId;
        this.title = title;
        this.description = description;
        this.businessContext = businessContext;
        this.engineeringContext = engineeringContext;
        this.requirements = requirements;
        this.estimatedMinutes = estimatedMinutes;
        this.difficulty = difficulty;
        this.sequence = sequence;
        this.updatedAt = LocalDateTime.now();
    }

    public void setPublication(String publication) {
        this.publication = publication;
        this.updatedAt = LocalDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getCategoryId() { return categoryId; }
    public UUID getSprintId() { return sprintId; }
    public UUID getRepositoryId() { return repositoryId; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getBusinessContext() { return businessContext; }
    public String getEngineeringContext() { return engineeringContext; }
    public String getRequirements() { return requirements; }
    public Integer getEstimatedMinutes() { return estimatedMinutes; }
    public String getDifficulty() { return difficulty; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public String getPublication() { return publication; }
    public Integer getSequence() { return sequence; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
}

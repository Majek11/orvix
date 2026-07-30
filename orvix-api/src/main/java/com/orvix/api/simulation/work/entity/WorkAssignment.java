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
    @Column(name = "created_at", insertable = false, updatable = false)
    private LocalDateTime createdAt;

    public WorkAssignment() {}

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
}

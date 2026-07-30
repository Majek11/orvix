package com.orvix.api.simulation.task.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.util.UUID;

@Entity
@Table(name = "tasks")
public class Task {
    @Id
    private UUID id;
    @Column(name = "sprint_id")
    private UUID sprintId;
    private String title;
    private String description;
    private String priority;
    private String difficulty;
    private String status;
    @Column(name = "repository_id")
    private UUID repositoryId;
    @Column(name = "problem_statement")
    private String problemStatement;
    @Column(name = "technical_context")
    private String technicalContext;
    @Column(name = "acceptance_criteria")
    private String acceptanceCriteria;
    @Column(name = "engineering_notes")
    private String engineeringNotes;

    public Task() {}

    public UUID getId() { return id; }
    public UUID getSprintId() { return sprintId; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getPriority() { return priority; }
    public String getDifficulty() { return difficulty; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public UUID getRepositoryId() { return repositoryId; }
    public String getProblemStatement() { return problemStatement; }
    public String getTechnicalContext() { return technicalContext; }
    public String getAcceptanceCriteria() { return acceptanceCriteria; }
    public String getEngineeringNotes() { return engineeringNotes; }
}

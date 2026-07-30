package com.orvix.api.simulation.contribution.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.util.UUID;
import java.time.LocalDateTime;

@Entity
@Table(name = "contributions")
public class Contribution {
    @Id
    private UUID id;

    @Column(name = "assignment_id")
    private UUID assignmentId;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "repository_id")
    private UUID repositoryId;

    private String branch;

    @Column(name = "commit_reference")
    private String commitReference;

    private String description;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    public Contribution() {}

    public Contribution(UUID id, UUID assignmentId, UUID userId, UUID repositoryId, String branch, String commitReference, String description, LocalDateTime createdAt) {
        this.id = id;
        this.assignmentId = assignmentId;
        this.userId = userId;
        this.repositoryId = repositoryId;
        this.branch = branch;
        this.commitReference = commitReference;
        this.description = description;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public UUID getAssignmentId() { return assignmentId; }
    public UUID getUserId() { return userId; }
    public UUID getRepositoryId() { return repositoryId; }
    public String getBranch() { return branch; }
    public String getCommitReference() { return commitReference; }
    public String getDescription() { return description; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}

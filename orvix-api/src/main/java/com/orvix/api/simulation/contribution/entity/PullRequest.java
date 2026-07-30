package com.orvix.api.simulation.contribution.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.util.UUID;
import java.time.LocalDateTime;

@Entity
@Table(name = "pull_requests")
public class PullRequest {
    @Id
    private UUID id;

    @Column(name = "contribution_id")
    private UUID contributionId;

    private String title;

    private String description;

    private String status;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    public PullRequest() {}

    public PullRequest(UUID id, UUID contributionId, String title, String description, String status, LocalDateTime createdAt) {
        this.id = id;
        this.contributionId = contributionId;
        this.title = title;
        this.description = description;
        this.status = status;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public UUID getContributionId() { return contributionId; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}

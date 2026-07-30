package com.orvix.api.simulation.review.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.util.UUID;
import java.time.LocalDateTime;

@Entity
@Table(name = "pull_request_reviews")
public class PullRequestReview {
    @Id
    private UUID id;

    @Column(name = "pull_request_id")
    private UUID pullRequestId;

    private String reviewer;

    private String summary;

    private String decision;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    public PullRequestReview() {}

    public PullRequestReview(UUID id, UUID pullRequestId, String reviewer, String summary, String decision, LocalDateTime createdAt) {
        this.id = id;
        this.pullRequestId = pullRequestId;
        this.reviewer = reviewer;
        this.summary = summary;
        this.decision = decision;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public UUID getPullRequestId() { return pullRequestId; }
    public String getReviewer() { return reviewer; }
    public String getSummary() { return summary; }
    public String getDecision() { return decision; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}

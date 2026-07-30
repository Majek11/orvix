package com.orvix.api.simulation.review.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.util.UUID;
import java.time.LocalDateTime;

@Entity
@Table(name = "pull_request_review_comments")
public class PullRequestReviewComment {
    @Id
    private UUID id;

    @Column(name = "review_id")
    private UUID reviewId;

    private String content;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    public PullRequestReviewComment() {}

    public PullRequestReviewComment(UUID id, UUID reviewId, String content, LocalDateTime createdAt) {
        this.id = id;
        this.reviewId = reviewId;
        this.content = content;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public UUID getReviewId() { return reviewId; }
    public String getContent() { return content; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}

package com.orvix.api.engineering.review.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "engineering_review_file_comments")
public class EngineeringReviewFileComment {

    @Id
    private UUID id;

    @Column(name = "review_id", nullable = false)
    private UUID reviewId;

    @Column(name = "file_path", nullable = false)
    private String filePath;

    @Column(name = "line_range")
    private String lineRange;

    @Column(name = "concern", columnDefinition = "TEXT")
    private String concern;

    @Column(name = "question", columnDefinition = "TEXT")
    private String question;

    @Column(name = "suggestion", columnDefinition = "TEXT")
    private String suggestion;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    public EngineeringReviewFileComment() {
    }

    public EngineeringReviewFileComment(UUID id, UUID reviewId, String filePath, String lineRange,
                                       String concern, String question, String suggestion, OffsetDateTime createdAt) {
        this.id = id;
        this.reviewId = reviewId;
        this.filePath = filePath;
        this.lineRange = lineRange;
        this.concern = concern;
        this.question = question;
        this.suggestion = suggestion;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getReviewId() { return reviewId; }
    public void setReviewId(UUID reviewId) { this.reviewId = reviewId; }

    public String getFilePath() { return filePath; }
    public void setFilePath(String filePath) { this.filePath = filePath; }

    public String getLineRange() { return lineRange; }
    public void setLineRange(String lineRange) { this.lineRange = lineRange; }

    public String getConcern() { return concern; }
    public void setConcern(String concern) { this.concern = concern; }

    public String getQuestion() { return question; }
    public void setQuestion(String question) { this.question = question; }

    public String getSuggestion() { return suggestion; }
    public void setSuggestion(String suggestion) { this.suggestion = suggestion; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}

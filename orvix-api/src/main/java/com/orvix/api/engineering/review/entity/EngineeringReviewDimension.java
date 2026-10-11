package com.orvix.api.engineering.review.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "engineering_review_dimensions")
public class EngineeringReviewDimension {

    @Id
    private UUID id;

    @Column(name = "review_id", nullable = false)
    private UUID reviewId;

    @Enumerated(EnumType.STRING)
    @Column(name = "dimension", nullable = false)
    private ReviewDimension dimension;

    @Enumerated(EnumType.STRING)
    @Column(name = "status", nullable = false)
    private DimensionStatus status;

    @Column(name = "notes", columnDefinition = "TEXT")
    private String notes;

    public EngineeringReviewDimension() {
    }

    public EngineeringReviewDimension(UUID id, UUID reviewId, ReviewDimension dimension, DimensionStatus status, String notes) {
        this.id = id;
        this.reviewId = reviewId;
        this.dimension = dimension;
        this.status = status;
        this.notes = notes;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getReviewId() { return reviewId; }
    public void setReviewId(UUID reviewId) { this.reviewId = reviewId; }

    public ReviewDimension getDimension() { return dimension; }
    public void setDimension(ReviewDimension dimension) { this.dimension = dimension; }

    public DimensionStatus getStatus() { return status; }
    public void setStatus(DimensionStatus status) { this.status = status; }

    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
}

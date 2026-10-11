package com.orvix.api.journey.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "recommendation_feedback")
public class RecommendationFeedback {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "recommendation_id", nullable = false)
    private UUID recommendationId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false)
    private String signal; // USEFUL | TOO_EASY | TOO_DIFFICULT | NOT_RELEVANT

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    public RecommendationFeedback() {}

    public RecommendationFeedback(UUID recommendationId, UUID userId, String signal) {
        this.recommendationId = recommendationId;
        this.userId = userId;
        this.signal = signal;
        this.createdAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getRecommendationId() { return recommendationId; }
    public UUID getUserId() { return userId; }
    public String getSignal() { return signal; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}

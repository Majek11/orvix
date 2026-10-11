package com.orvix.api.journey.repository;

import com.orvix.api.journey.entity.RecommendationFeedback;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface RecommendationFeedbackRepository extends JpaRepository<RecommendationFeedback, UUID> {
    List<RecommendationFeedback> findByRecommendationId(UUID recommendationId);
    boolean existsByRecommendationIdAndUserId(UUID recommendationId, UUID userId);
}

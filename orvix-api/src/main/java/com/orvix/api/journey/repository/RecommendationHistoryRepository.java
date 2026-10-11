package com.orvix.api.journey.repository;

import com.orvix.api.journey.entity.RecommendationHistory;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface RecommendationHistoryRepository extends JpaRepository<RecommendationHistory, UUID> {

    List<RecommendationHistory> findByUserIdOrderByRecommendedAtDesc(UUID userId);

    Optional<RecommendationHistory> findFirstByUserIdAndStatusOrderByRecommendedAtDesc(UUID userId, String status);

    @Query("SELECT r FROM RecommendationHistory r WHERE r.userId = :userId AND r.status IN ('PENDING', 'STARTED') ORDER BY r.recommendedAt DESC LIMIT 1")
    Optional<RecommendationHistory> findActiveRecommendation(UUID userId);

    @Query("SELECT r.scenarioId FROM RecommendationHistory r WHERE r.userId = :userId AND r.status = 'COMPLETED' ORDER BY r.actedAt DESC")
    List<UUID> findRecentlyCompletedScenarioIds(UUID userId);

    @Query("SELECT r.scenarioId FROM RecommendationHistory r WHERE r.userId = :userId ORDER BY r.recommendedAt DESC LIMIT 5")
    List<UUID> findRecentlyRecommendedScenarioIds(UUID userId);
}

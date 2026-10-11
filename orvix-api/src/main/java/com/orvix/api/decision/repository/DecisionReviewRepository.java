package com.orvix.api.decision.repository;

import com.orvix.api.decision.entity.DecisionReview;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface DecisionReviewRepository extends JpaRepository<DecisionReview, UUID> {
    List<DecisionReview> findByDecisionIdOrderByCreatedAtAsc(UUID decisionId);
}

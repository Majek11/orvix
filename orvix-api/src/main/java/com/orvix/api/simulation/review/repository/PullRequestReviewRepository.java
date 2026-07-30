package com.orvix.api.simulation.review.repository;

import com.orvix.api.simulation.review.entity.PullRequestReview;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface PullRequestReviewRepository extends JpaRepository<PullRequestReview, UUID> {
    List<PullRequestReview> findByPullRequestIdOrderByCreatedAtDesc(UUID pullRequestId);
}

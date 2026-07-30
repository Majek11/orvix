package com.orvix.api.simulation.review.repository;

import com.orvix.api.simulation.review.entity.PullRequestReviewComment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface PullRequestReviewCommentRepository extends JpaRepository<PullRequestReviewComment, UUID> {
    List<PullRequestReviewComment> findByReviewIdOrderByCreatedAtAsc(UUID reviewId);
}

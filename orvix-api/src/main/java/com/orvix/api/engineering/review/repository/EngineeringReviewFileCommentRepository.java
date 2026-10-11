package com.orvix.api.engineering.review.repository;

import com.orvix.api.engineering.review.entity.EngineeringReviewFileComment;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface EngineeringReviewFileCommentRepository extends JpaRepository<EngineeringReviewFileComment, UUID> {
    List<EngineeringReviewFileComment> findByReviewIdOrderByCreatedAtAsc(UUID reviewId);
}

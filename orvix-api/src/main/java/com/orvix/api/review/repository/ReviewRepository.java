package com.orvix.api.review.repository;

import com.orvix.api.review.entity.Review;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface ReviewRepository extends JpaRepository<Review, UUID> {
    List<Review> findBySubmissionIdIn(List<UUID> submissionIds);
    List<Review> findBySubmissionId(UUID submissionId);
}

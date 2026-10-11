package com.orvix.api.engineering.review.repository;

import com.orvix.api.engineering.review.entity.EngineeringReviewDimension;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface EngineeringReviewDimensionRepository extends JpaRepository<EngineeringReviewDimension, UUID> {
    List<EngineeringReviewDimension> findByReviewId(UUID reviewId);
}

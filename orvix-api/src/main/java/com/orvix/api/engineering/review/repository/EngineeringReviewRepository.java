package com.orvix.api.engineering.review.repository;

import com.orvix.api.engineering.review.entity.EngineeringReview;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EngineeringReviewRepository extends JpaRepository<EngineeringReview, UUID> {
    List<EngineeringReview> findByWorkRepositoryLinkIdOrderByIterationNumberAsc(UUID workRepositoryLinkId);
    
    Optional<EngineeringReview> findFirstByWorkRepositoryLinkIdOrderByIterationNumberDesc(UUID workRepositoryLinkId);
    
    long countByWorkRepositoryLinkId(UUID workRepositoryLinkId);
}

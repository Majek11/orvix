package com.orvix.api.competency.repository;

import com.orvix.api.competency.entity.CompetencyEvidence;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface CompetencyEvidenceRepository extends JpaRepository<CompetencyEvidence, UUID> {
    List<CompetencyEvidence> findByUserIdOrderByCreatedAtDesc(UUID userId);
    List<CompetencyEvidence> findByUserIdAndCompetencyIdOrderByCreatedAtDesc(UUID userId, UUID competencyId);
    List<CompetencyEvidence> findByReviewId(UUID reviewId);
}

package com.orvix.api.record.repository;

import com.orvix.api.record.entity.FeaturedEvidence;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FeaturedEvidenceRepository extends JpaRepository<FeaturedEvidence, UUID> {
    List<FeaturedEvidence> findByUserIdOrderByFeaturedAtDesc(UUID userId);
    Optional<FeaturedEvidence> findByUserIdAndEvidenceId(UUID userId, UUID evidenceId);
    void deleteByUserIdAndEvidenceId(UUID userId, UUID evidenceId);
}

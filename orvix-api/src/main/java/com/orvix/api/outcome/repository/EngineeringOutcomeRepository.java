package com.orvix.api.outcome.repository;

import com.orvix.api.outcome.entity.EngineeringOutcome;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EngineeringOutcomeRepository extends JpaRepository<EngineeringOutcome, UUID> {
    List<EngineeringOutcome> findByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<EngineeringOutcome> findByUserIdAndDecisionId(UUID userId, UUID decisionId);
    List<EngineeringOutcome> findByTeamIdOrderByCreatedAtDesc(UUID teamId);
    List<EngineeringOutcome> findByCompanyIdOrderByCreatedAtDesc(UUID companyId);
}

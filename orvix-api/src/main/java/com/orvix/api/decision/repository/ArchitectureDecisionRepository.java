package com.orvix.api.decision.repository;

import com.orvix.api.decision.entity.ArchitectureDecision;
import com.orvix.api.decision.entity.DecisionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ArchitectureDecisionRepository extends JpaRepository<ArchitectureDecision, UUID> {

    List<ArchitectureDecision> findByUserIdOrderBySubmittedAtDesc(UUID userId);

    Optional<ArchitectureDecision> findByUserIdAndScenarioId(UUID userId, UUID scenarioId);

    long countByScenarioId(UUID scenarioId);

    List<ArchitectureDecision> findByTeamIdOrderBySubmittedAtDesc(UUID teamId);

    List<ArchitectureDecision> findByCompanyIdAndStatusOrderBySubmittedAtDesc(UUID companyId, DecisionStatus status);

    @Query("SELECT COALESCE(MAX(d.adrNumber), 0) FROM ArchitectureDecision d WHERE d.teamId = :teamId")
    int findMaxAdrNumberForTeam(@Param("teamId") UUID teamId);
}

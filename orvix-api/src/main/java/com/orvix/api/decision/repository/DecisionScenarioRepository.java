package com.orvix.api.decision.repository;

import com.orvix.api.decision.entity.DecisionScenario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.UUID;

public interface DecisionScenarioRepository extends JpaRepository<DecisionScenario, UUID> {

    @Query("SELECT s FROM DecisionScenario s WHERE s.companyId = :companyId OR s.companyId IS NULL ORDER BY s.createdAt DESC")
    List<DecisionScenario> findByCompanyIdOrGlobal(@Param("companyId") UUID companyId);

    List<DecisionScenario> findAllByOrderByCreatedAtDesc();
}

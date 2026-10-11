package com.orvix.api.outcome.repository;

import com.orvix.api.outcome.entity.OutcomeScenario;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface OutcomeScenarioRepository extends JpaRepository<OutcomeScenario, UUID> {
    Optional<OutcomeScenario> findByDecisionScenarioId(UUID decisionScenarioId);
}

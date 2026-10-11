package com.orvix.api.outcome.repository;

import com.orvix.api.outcome.entity.OutcomeReflection;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface OutcomeReflectionRepository extends JpaRepository<OutcomeReflection, UUID> {
    Optional<OutcomeReflection> findByOutcomeId(UUID outcomeId);
}

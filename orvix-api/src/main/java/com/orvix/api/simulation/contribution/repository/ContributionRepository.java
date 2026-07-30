package com.orvix.api.simulation.contribution.repository;

import com.orvix.api.simulation.contribution.entity.Contribution;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.Optional;

public interface ContributionRepository extends JpaRepository<Contribution, UUID> {
    Optional<Contribution> findByUserId(UUID userId);
}

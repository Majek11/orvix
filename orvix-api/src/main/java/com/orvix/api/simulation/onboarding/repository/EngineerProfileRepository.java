package com.orvix.api.simulation.onboarding.repository;

import com.orvix.api.simulation.onboarding.entity.EngineerProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface EngineerProfileRepository extends JpaRepository<EngineerProfile, UUID> {
    Optional<EngineerProfile> findByUserId(UUID userId);

    boolean existsByUserId(UUID userId);
}

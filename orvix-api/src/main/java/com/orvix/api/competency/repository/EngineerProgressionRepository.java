package com.orvix.api.competency.repository;

import com.orvix.api.competency.entity.EngineerProgression;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface EngineerProgressionRepository extends JpaRepository<EngineerProgression, UUID> {
    Optional<EngineerProgression> findByUserId(UUID userId);
}

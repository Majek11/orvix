package com.orvix.api.competency.repository;

import com.orvix.api.competency.entity.EngineerCompetencyProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface EngineerCompetencyProfileRepository extends JpaRepository<EngineerCompetencyProfile, UUID> {
    List<EngineerCompetencyProfile> findByUserId(UUID userId);
    Optional<EngineerCompetencyProfile> findByUserIdAndCompetencyId(UUID userId, UUID competencyId);
}

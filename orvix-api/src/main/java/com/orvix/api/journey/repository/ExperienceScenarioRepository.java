package com.orvix.api.journey.repository;

import com.orvix.api.journey.entity.ExperienceScenario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ExperienceScenarioRepository extends JpaRepository<ExperienceScenario, UUID> {
    Optional<ExperienceScenario> findBySlug(String slug);
    List<ExperienceScenario> findByComplexity(String complexity);
    List<ExperienceScenario> findByIndustry(String industry);

    @Query("SELECT s FROM ExperienceScenario s WHERE s.industry = :industry OR s.industry IS NULL")
    List<ExperienceScenario> findByIndustryOrGeneric(String industry);
}

package com.orvix.api.incident.repository;

import com.orvix.api.incident.entity.Incident;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IncidentRepository extends JpaRepository<Incident, UUID> {
    List<Incident> findByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<Incident> findByUserIdAndScenarioId(UUID userId, UUID scenarioId);

    long countByScenarioId(UUID scenarioId);
    Optional<Incident> findFirstByUserIdAndCompanyIdOrderByCreatedAtDesc(UUID userId, UUID companyId);
}

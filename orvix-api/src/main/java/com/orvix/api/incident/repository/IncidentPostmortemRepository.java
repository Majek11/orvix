package com.orvix.api.incident.repository;

import com.orvix.api.incident.entity.IncidentPostmortem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface IncidentPostmortemRepository extends JpaRepository<IncidentPostmortem, UUID> {
    Optional<IncidentPostmortem> findByIncidentId(UUID incidentId);
}

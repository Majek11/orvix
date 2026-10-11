package com.orvix.api.incident.repository;

import com.orvix.api.incident.entity.IncidentHypothesis;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface IncidentHypothesisRepository extends JpaRepository<IncidentHypothesis, UUID> {
    List<IncidentHypothesis> findByIncidentIdOrderByCreatedAtAsc(UUID incidentId);
}

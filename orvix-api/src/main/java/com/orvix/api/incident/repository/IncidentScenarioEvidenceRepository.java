package com.orvix.api.incident.repository;

import com.orvix.api.incident.entity.EvidenceType;
import com.orvix.api.incident.entity.IncidentScenarioEvidence;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface IncidentScenarioEvidenceRepository extends JpaRepository<IncidentScenarioEvidence, UUID> {
    List<IncidentScenarioEvidence> findByScenarioIdOrderBySortOrderAsc(UUID scenarioId);

    void deleteByScenarioId(UUID scenarioId);
    Optional<IncidentScenarioEvidence> findByScenarioIdAndEvidenceType(UUID scenarioId, EvidenceType evidenceType);
}

package com.orvix.api.incident.repository;

import com.orvix.api.incident.entity.IncidentScenario;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface IncidentScenarioRepository extends JpaRepository<IncidentScenario, UUID> {
    List<IncidentScenario> findByCompanyId(UUID companyId);

    List<IncidentScenario> findByPublication(String publication);

    List<IncidentScenario> findByCompanyIdAndPublication(UUID companyId, String publication);
}

package com.orvix.api.company.repository;

import com.orvix.api.company.entity.EngineeringInitiative;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface EngineeringInitiativeRepository extends JpaRepository<EngineeringInitiative, UUID> {
    List<EngineeringInitiative> findByCompanyIdAndStatusOrderByStatus(UUID companyId, String status);
    List<EngineeringInitiative> findByTeamIdAndStatus(UUID teamId, String status);
    List<EngineeringInitiative> findByCompanyId(UUID companyId);
}

package com.orvix.api.company.repository;

import com.orvix.api.company.entity.EngineeringConstraint;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface EngineeringConstraintRepository extends JpaRepository<EngineeringConstraint, UUID> {
    List<EngineeringConstraint> findByCompanyIdOrderBySortOrder(UUID companyId);
    List<EngineeringConstraint> findByProductIdOrderBySortOrder(UUID productId);
}

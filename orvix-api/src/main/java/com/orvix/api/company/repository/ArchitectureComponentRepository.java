package com.orvix.api.company.repository;

import com.orvix.api.company.entity.ArchitectureComponent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface ArchitectureComponentRepository extends JpaRepository<ArchitectureComponent, UUID> {
    List<ArchitectureComponent> findByProductIdOrderBySortOrder(UUID productId);
}

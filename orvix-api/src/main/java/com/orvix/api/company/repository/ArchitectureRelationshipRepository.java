package com.orvix.api.company.repository;

import com.orvix.api.company.entity.ArchitectureRelationship;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.UUID;

public interface ArchitectureRelationshipRepository extends JpaRepository<ArchitectureRelationship, UUID> {
    @Query("SELECT r FROM ArchitectureRelationship r WHERE r.fromComponentId IN :componentIds OR r.toComponentId IN :componentIds")
    List<ArchitectureRelationship> findByComponentIds(@Param("componentIds") List<UUID> componentIds);
}

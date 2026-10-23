package com.orvix.api.simulation.work.repository;

import com.orvix.api.simulation.work.entity.CompletionRequirement;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface CompletionRequirementRepository extends JpaRepository<CompletionRequirement, UUID> {
    List<CompletionRequirement> findByWorkAssignmentId(UUID workAssignmentId);

    void deleteByWorkAssignmentId(UUID workAssignmentId);
}

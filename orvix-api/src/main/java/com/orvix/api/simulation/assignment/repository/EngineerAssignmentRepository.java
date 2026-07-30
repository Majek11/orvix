package com.orvix.api.simulation.assignment.repository;

import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.Optional;

public interface EngineerAssignmentRepository extends JpaRepository<EngineerAssignment, UUID> {
    Optional<EngineerAssignment> findByUserId(UUID userId);
}

package com.orvix.api.simulation.assignment.repository;

import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.Optional;

public interface EngineerAssignmentRepository extends JpaRepository<EngineerAssignment, UUID> {

    Optional<EngineerAssignment> findFirstByUserIdAndStatusOrderByAssignedAtDesc(UUID userId, String status);

    /** The ticket the engineer is working on now. Finished tickets are COMPLETED (one ACTIVE per user, V44). */
    default Optional<EngineerAssignment> findActiveByUserId(UUID userId) {
        return findFirstByUserIdAndStatusOrderByAssignedAtDesc(userId, "ACTIVE");
    }

    long countByWorkAssignmentId(UUID workAssignmentId);

    /** Whether the engineer has been given this ticket (now or before). */
    boolean existsByUserIdAndWorkAssignmentId(UUID userId, UUID workAssignmentId);
}

package com.orvix.api.simulation.work.repository;

import com.orvix.api.simulation.work.entity.WorkAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;
import java.util.UUID;

public interface WorkAssignmentRepository extends JpaRepository<WorkAssignment, UUID> {
    @Query("SELECT wa FROM WorkAssignment wa JOIN Sprint s ON wa.sprintId = s.id JOIN Team tm ON s.teamId = tm.id WHERE tm.companyId = :companyId AND wa.publication = 'PUBLISHED' AND wa.id NOT IN (SELECT ea.workAssignmentId FROM EngineerAssignment ea WHERE ea.userId = :userId AND ea.workAssignmentId IS NOT NULL) ORDER BY wa.sequence ASC, wa.createdAt ASC, wa.id ASC LIMIT 1")
    Optional<WorkAssignment> findFirstUnassignedWorkAssignmentForUser(@Param("companyId") UUID companyId, @Param("userId") UUID userId);

    @Query("SELECT wa FROM WorkAssignment wa JOIN Sprint s ON wa.sprintId = s.id JOIN Team tm ON s.teamId = tm.id WHERE tm.companyId = :companyId AND wa.status = :status AND wa.publication = 'PUBLISHED' ORDER BY wa.sequence ASC, wa.createdAt ASC, wa.id ASC LIMIT 1")
    Optional<WorkAssignment> findFirstAvailableWorkAssignmentByCompanyId(@Param("companyId") UUID companyId, @Param("status") String status);

    /** Whether a company has at least one ticket engineers can be given; companies without one are not offered. */
    @Query("SELECT count(wa) > 0 FROM WorkAssignment wa JOIN Sprint s ON wa.sprintId = s.id JOIN Team tm ON s.teamId = tm.id WHERE tm.companyId = :companyId AND wa.publication = 'PUBLISHED'")
    boolean existsPublishedTicketForCompany(@Param("companyId") UUID companyId);
}

package com.orvix.api.simulation.task.repository;

import com.orvix.api.simulation.task.entity.Task;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;
import java.util.Optional;

public interface TaskRepository extends JpaRepository<Task, UUID> {
    List<Task> findBySprintId(UUID sprintId);
    Optional<Task> findFirstByStatusOrderByIdAsc(String status);
    
    @Query("SELECT t FROM Task t JOIN Sprint s ON t.sprintId = s.id JOIN Team tm ON s.teamId = tm.id WHERE tm.companyId = :companyId AND t.status = :status ORDER BY t.id ASC LIMIT 1")
    Optional<Task> findFirstAvailableTaskByCompanyId(@Param("companyId") UUID companyId, @Param("status") String status);

    @Query("SELECT t FROM Task t JOIN Sprint s ON t.sprintId = s.id JOIN Team tm ON s.teamId = tm.id WHERE tm.companyId = :companyId AND t.id NOT IN (SELECT ea.taskId FROM EngineerAssignment ea WHERE ea.userId = :userId) ORDER BY t.id ASC LIMIT 1")
    Optional<Task> findFirstUnassignedTaskForUser(@Param("companyId") UUID companyId, @Param("userId") UUID userId);
}

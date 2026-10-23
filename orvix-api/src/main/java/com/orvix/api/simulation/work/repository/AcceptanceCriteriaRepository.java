package com.orvix.api.simulation.work.repository;

import com.orvix.api.simulation.work.entity.AcceptanceCriteria;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface AcceptanceCriteriaRepository extends JpaRepository<AcceptanceCriteria, UUID> {
    List<AcceptanceCriteria> findByWorkAssignmentIdOrderBySortOrderAsc(UUID workAssignmentId);

    void deleteByWorkAssignmentId(UUID workAssignmentId);
}

package com.orvix.api.simulation.work.repository;

import com.orvix.api.simulation.work.entity.EngineeringNote;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface EngineeringNoteRepository extends JpaRepository<EngineeringNote, UUID> {
    List<EngineeringNote> findByWorkAssignmentIdOrderBySortOrderAsc(UUID workAssignmentId);

    void deleteByWorkAssignmentId(UUID workAssignmentId);
}

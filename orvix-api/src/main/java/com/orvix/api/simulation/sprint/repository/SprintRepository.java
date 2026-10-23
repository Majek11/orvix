package com.orvix.api.simulation.sprint.repository;

import com.orvix.api.simulation.sprint.entity.Sprint;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.List;

public interface SprintRepository extends JpaRepository<Sprint, UUID> {
    List<Sprint> findByTeamIdAndStatus(UUID teamId, String status);

    List<Sprint> findByTeamId(UUID teamId);
}

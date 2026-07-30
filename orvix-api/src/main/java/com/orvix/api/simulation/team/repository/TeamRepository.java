package com.orvix.api.simulation.team.repository;

import com.orvix.api.simulation.team.entity.Team;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.List;

public interface TeamRepository extends JpaRepository<Team, UUID> {
    List<Team> findByCompanyId(UUID companyId);
}

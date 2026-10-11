package com.orvix.api.competency.repository;

import com.orvix.api.competency.entity.ProgressionLevel;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface ProgressionLevelRepository extends JpaRepository<ProgressionLevel, UUID> {
    Optional<ProgressionLevel> findByLevelKey(String levelKey);
    List<ProgressionLevel> findAllByOrderByRankOrderAsc();
}

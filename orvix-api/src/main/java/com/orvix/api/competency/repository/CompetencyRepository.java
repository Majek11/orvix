package com.orvix.api.competency.repository;

import com.orvix.api.competency.entity.Competency;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface CompetencyRepository extends JpaRepository<Competency, UUID> {
    Optional<Competency> findByKey(String key);
}

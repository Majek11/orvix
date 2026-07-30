package com.orvix.api.simulation.repository.repository;

import com.orvix.api.simulation.repository.entity.Repository;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface RepositoryRepository extends JpaRepository<Repository, UUID> {
}

package com.orvix.api.github.repository;

import com.orvix.api.github.entity.WorkRepositoryLink;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface WorkRepositoryLinkRepository extends JpaRepository<WorkRepositoryLink, UUID> {
    Optional<WorkRepositoryLink> findByAssignmentId(UUID assignmentId);
}

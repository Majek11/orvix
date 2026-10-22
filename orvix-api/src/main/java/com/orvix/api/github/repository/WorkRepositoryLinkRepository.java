package com.orvix.api.github.repository;

import com.orvix.api.github.entity.WorkRepositoryLink;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface WorkRepositoryLinkRepository extends JpaRepository<WorkRepositoryLink, UUID> {
    Optional<WorkRepositoryLink> findByAssignmentId(UUID assignmentId);

    /** Row lock so two reviews of the same work are serialised (SELECT ... FOR UPDATE). */
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    @org.springframework.data.jpa.repository.Query("SELECT l FROM WorkRepositoryLink l WHERE l.id = :id")
    java.util.Optional<WorkRepositoryLink> lockById(@org.springframework.data.repository.query.Param("id") java.util.UUID id);
}

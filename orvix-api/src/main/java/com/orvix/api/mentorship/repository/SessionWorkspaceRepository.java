package com.orvix.api.mentorship.repository;

import com.orvix.api.mentorship.entity.SessionWorkspace;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface SessionWorkspaceRepository extends JpaRepository<SessionWorkspace, UUID> {
    Optional<SessionWorkspace> findBySessionId(UUID sessionId);
}

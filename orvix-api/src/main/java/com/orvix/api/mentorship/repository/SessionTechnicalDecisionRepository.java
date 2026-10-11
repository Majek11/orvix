package com.orvix.api.mentorship.repository;

import com.orvix.api.mentorship.entity.SessionTechnicalDecision;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface SessionTechnicalDecisionRepository extends JpaRepository<SessionTechnicalDecision, UUID> {
    List<SessionTechnicalDecision> findByWorkspaceIdOrderByCreatedAtAsc(UUID workspaceId);
}

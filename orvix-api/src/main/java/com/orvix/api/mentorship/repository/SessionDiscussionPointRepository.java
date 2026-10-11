package com.orvix.api.mentorship.repository;

import com.orvix.api.mentorship.entity.SessionDiscussionPoint;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface SessionDiscussionPointRepository extends JpaRepository<SessionDiscussionPoint, UUID> {
    List<SessionDiscussionPoint> findByWorkspaceIdOrderByCreatedAtAsc(UUID workspaceId);
}

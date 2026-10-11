package com.orvix.api.mentorship.repository;

import com.orvix.api.mentorship.entity.SessionActionItem;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface SessionActionItemRepository extends JpaRepository<SessionActionItem, UUID> {
    List<SessionActionItem> findByWorkspaceIdOrderByCreatedAtAsc(UUID workspaceId);
}

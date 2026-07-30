package com.orvix.api.timeline.repository;

import com.orvix.api.timeline.entity.TimelineEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface TimelineEventRepository extends JpaRepository<TimelineEvent, UUID> {
    List<TimelineEvent> findByUserIdOrderByCreatedAtDesc(UUID userId);
}

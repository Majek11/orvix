package com.orvix.api.mentor.repository;

import com.orvix.api.mentor.entity.MentorMessage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface MentorMessageRepository extends JpaRepository<MentorMessage, UUID> {
    List<MentorMessage> findBySessionIdOrderByCreatedAtAsc(UUID sessionId);
    long countBySessionId(UUID sessionId);
}

package com.orvix.api.mentor.repository;

import com.orvix.api.mentor.entity.MentorMode;
import com.orvix.api.mentor.entity.MentorSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface MentorSessionRepository extends JpaRepository<MentorSession, UUID> {
    Optional<MentorSession> findByUserIdAndAssignmentIdAndMode(UUID userId, UUID assignmentId, MentorMode mode);
    List<MentorSession> findByUserIdAndAssignmentIdOrderByCreatedAtDesc(UUID userId, UUID assignmentId);
    List<MentorSession> findByUserIdOrderByCreatedAtDesc(UUID userId);
}

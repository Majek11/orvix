package com.orvix.api.mentorship.repository;

import com.orvix.api.mentorship.entity.MeetParticipantState;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface MeetParticipantStateRepository extends JpaRepository<MeetParticipantState, UUID> {
    Optional<MeetParticipantState> findBySessionIdAndUserId(UUID sessionId, UUID userId);
}

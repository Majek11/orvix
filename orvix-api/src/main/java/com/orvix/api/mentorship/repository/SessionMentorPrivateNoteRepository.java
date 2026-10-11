package com.orvix.api.mentorship.repository;

import com.orvix.api.mentorship.entity.SessionMentorPrivateNote;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface SessionMentorPrivateNoteRepository extends JpaRepository<SessionMentorPrivateNote, UUID> {
    Optional<SessionMentorPrivateNote> findBySessionId(UUID sessionId);
}

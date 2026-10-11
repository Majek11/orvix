package com.orvix.api.mentorship.repository;

import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.SessionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface BookedMentorSessionRepository extends JpaRepository<BookedMentorSession, UUID> {

    Optional<BookedMentorSession> findByExternalBookingId(String externalBookingId);

    List<BookedMentorSession> findByEngineerIdOrderByScheduledStartDesc(UUID engineerId);

    List<BookedMentorSession> findByMentorIdOrderByScheduledStartDesc(UUID mentorId);

    @Query("SELECT s FROM BookedMentorSession s WHERE s.engineerId = :engineerId AND s.status IN (:statuses) ORDER BY s.scheduledStart ASC")
    List<BookedMentorSession> findEngineerSessionsByStatuses(UUID engineerId, List<SessionStatus> statuses);

    @Query("SELECT s FROM BookedMentorSession s WHERE s.mentorId = :mentorId AND s.status IN (:statuses) ORDER BY s.scheduledStart ASC")
    List<BookedMentorSession> findMentorSessionsByStatuses(UUID mentorId, List<SessionStatus> statuses);
}

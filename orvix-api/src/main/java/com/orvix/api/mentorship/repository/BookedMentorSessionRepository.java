package com.orvix.api.mentorship.repository;

import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.SessionStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.OffsetDateTime;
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

    /**
     * Rooms worth reconciling with the media server: meetings started in the last 12 hours that are
     * still scheduled, and meetings ended in the last hour (their room must be gone).
     */
    @Query("SELECT s FROM BookedMentorSession s WHERE s.meetRoomName IS NOT NULL AND ("
            + "(s.status = com.orvix.api.mentorship.entity.SessionStatus.SCHEDULED AND s.meetingStartedAt > :startedAfter) "
            + "OR (s.meetingEndedAt > :endedAfter))")
    List<BookedMentorSession> findMeetingsToReconcile(OffsetDateTime startedAfter, OffsetDateTime endedAfter);

    /**
     * Records that the meeting room was opened. A targeted UPDATE that does not touch the @Version
     * column, so this bookkeeping can never make a concurrent host action (lock, end) fail with 409.
     */
    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true)
    @Query("UPDATE BookedMentorSession s SET s.meetingStartedAt = COALESCE(s.meetingStartedAt, :at), "
            + "s.meetRoomName = :room WHERE s.id = :id")
    int markMeetingOpened(UUID id, String room, OffsetDateTime at);

    /** First participant presence (from provider webhooks); version-neutral like markMeetingOpened. */
    @org.springframework.data.jpa.repository.Modifying(flushAutomatically = true)
    @Query("UPDATE BookedMentorSession s SET s.meetJoinedAt = :at WHERE s.id = :id AND s.meetJoinedAt IS NULL")
    int markFirstJoin(UUID id, OffsetDateTime at);

    /** Whether the mentor already has a scheduled session, or a booking awaiting payment, overlapping [start, end). */
    @Query("SELECT COUNT(s) > 0 FROM BookedMentorSession s WHERE s.mentorId = :mentorId "
            + "AND s.status IN (com.orvix.api.mentorship.entity.SessionStatus.SCHEDULED, com.orvix.api.mentorship.entity.SessionStatus.PENDING) "
            + "AND s.scheduledStart < :end AND s.scheduledEnd > :start")
    boolean existsMentorOverlap(UUID mentorId, OffsetDateTime start, OffsetDateTime end);

    /** Whether the engineer already has a scheduled session, or a booking awaiting payment, overlapping [start, end). */
    @Query("SELECT COUNT(s) > 0 FROM BookedMentorSession s WHERE s.engineerId = :engineerId "
            + "AND s.status IN (com.orvix.api.mentorship.entity.SessionStatus.SCHEDULED, com.orvix.api.mentorship.entity.SessionStatus.PENDING) "
            + "AND s.scheduledStart < :end AND s.scheduledEnd > :start")
    boolean existsEngineerOverlap(UUID engineerId, OffsetDateTime start, OffsetDateTime end);
}

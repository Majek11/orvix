package com.orvix.api.mentorship.repository;

import com.orvix.api.mentorship.entity.HumanMentorProfile;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface HumanMentorProfileRepository extends JpaRepository<HumanMentorProfile, UUID> {

    Optional<HumanMentorProfile> findByUserId(UUID userId);

    List<HumanMentorProfile> findByIsPublishedTrue();

    /** Public discovery: published by the mentor AND approved by an administrator. */
    @Query("SELECT p FROM HumanMentorProfile p WHERE p.isPublished = true "
            + "AND p.approvalStatus = com.orvix.api.mentorship.entity.MentorApprovalStatus.APPROVED")
    List<HumanMentorProfile> findDiscoverable();

    List<HumanMentorProfile> findByApprovalStatusOrderByUpdatedAtAsc(com.orvix.api.mentorship.entity.MentorApprovalStatus status);

    @Query("SELECT p FROM HumanMentorProfile p WHERE p.isPublished = true AND p.schedulingConnected = true "
            + "AND p.approvalStatus = com.orvix.api.mentorship.entity.MentorApprovalStatus.APPROVED")
    List<HumanMentorProfile> findAvailableMentors();

    /**
     * Loads the mentor row with a row lock (SELECT ... FOR UPDATE). Bookings for the same mentor
     * serialise on it, so two concurrent requests cannot both pass the overlap check.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM HumanMentorProfile p WHERE p.id = :id")
    Optional<HumanMentorProfile> lockById(UUID id);
}

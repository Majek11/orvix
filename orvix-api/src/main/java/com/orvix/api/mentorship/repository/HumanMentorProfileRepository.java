package com.orvix.api.mentorship.repository;

import com.orvix.api.mentorship.entity.HumanMentorProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface HumanMentorProfileRepository extends JpaRepository<HumanMentorProfile, UUID> {

    Optional<HumanMentorProfile> findByUserId(UUID userId);

    List<HumanMentorProfile> findByIsPublishedTrue();

    @Query("SELECT p FROM HumanMentorProfile p WHERE p.isPublished = true AND p.schedulingConnected = true")
    List<HumanMentorProfile> findAvailableMentors();
}

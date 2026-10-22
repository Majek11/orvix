package com.orvix.api.mentor.repository;

import com.orvix.api.mentor.entity.MentorUsage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.OffsetDateTime;
import java.util.UUID;

public interface MentorUsageRepository extends JpaRepository<MentorUsage, UUID> {
    long countByUserIdAndCreatedAtGreaterThanEqual(UUID userId, OffsetDateTime since);
}

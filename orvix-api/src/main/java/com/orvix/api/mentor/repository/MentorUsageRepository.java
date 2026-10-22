package com.orvix.api.mentor.repository;

import com.orvix.api.mentor.entity.MentorUsage;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public interface MentorUsageRepository extends JpaRepository<MentorUsage, UUID> {
    long countByUserIdAndCreatedAtGreaterThanEqual(UUID userId, OffsetDateTime since);

    long countByCreatedAtGreaterThanEqual(OffsetDateTime since);

    @Query("SELECT COALESCE(SUM(u.costMicros), 0) FROM MentorUsage u WHERE u.userId = :userId")
    long sumCostMicrosByUserId(@Param("userId") UUID userId);

    @Query("SELECT COALESCE(SUM(u.costMicros), 0) FROM MentorUsage u WHERE u.createdAt >= :since")
    long sumCostMicrosSince(@Param("since") OffsetDateTime since);

    @Query("SELECT COUNT(DISTINCT u.userId) FROM MentorUsage u WHERE u.createdAt >= :since")
    long countDistinctUsersSince(@Param("since") OffsetDateTime since);

    /** Rows of [userId, replies, costMicros], highest cost first. */
    @Query("SELECT u.userId, COUNT(u), SUM(u.costMicros) FROM MentorUsage u WHERE u.createdAt >= :since "
            + "GROUP BY u.userId ORDER BY SUM(u.costMicros) DESC, COUNT(u) DESC")
    List<Object[]> topUsersSince(@Param("since") OffsetDateTime since, Pageable page);
}

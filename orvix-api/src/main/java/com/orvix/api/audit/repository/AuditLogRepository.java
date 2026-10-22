package com.orvix.api.audit.repository;

import com.orvix.api.audit.entity.AuditLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface AuditLogRepository extends JpaRepository<AuditLog, UUID>,
        org.springframework.data.jpa.repository.JpaSpecificationExecutor<AuditLog> {

    java.util.Optional<AuditLog> findFirstByUserIdAndEventInOrderByCreatedAtDesc(UUID userId, java.util.Collection<String> events);

    long countByEventInAndCreatedAtAfter(java.util.Collection<String> events, java.time.LocalDateTime after);

    @Query("SELECT COUNT(DISTINCT a.userId) FROM AuditLog a WHERE a.event IN :events AND a.createdAt > :after")
    long countDistinctUsersByEventInAndCreatedAtAfter(@org.springframework.data.repository.query.Param("events") java.util.Collection<String> events,
                                                       @org.springframework.data.repository.query.Param("after") java.time.LocalDateTime after);


    List<AuditLog> findByUserIdOrderByCreatedAtDesc(UUID userId);

    @Query(value = "SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT :limit", nativeQuery = true)
    List<AuditLog> findTopByOrderByCreatedAtDesc(int limit);
}

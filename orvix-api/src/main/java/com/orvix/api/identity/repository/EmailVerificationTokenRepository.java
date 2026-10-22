package com.orvix.api.identity.repository;

import com.orvix.api.identity.entity.EmailVerificationToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface EmailVerificationTokenRepository extends JpaRepository<EmailVerificationToken, UUID> {
    Optional<EmailVerificationToken> findByToken(String token);
    void deleteByUserId(UUID userId);

    Optional<EmailVerificationToken> findFirstByUserIdOrderByCreatedAtDesc(UUID userId);

    /**
     * Single-use consumption: marks the token used only if it is unused and unexpired, in one
     * statement. Two concurrent requests with the same token cannot both succeed.
     */
    @org.springframework.data.jpa.repository.Modifying(clearAutomatically = true, flushAutomatically = true)
    @org.springframework.data.jpa.repository.Query("UPDATE EmailVerificationToken t SET t.used = true WHERE t.token = :tokenHash AND t.used = false AND t.expiresAt > :now")
    int consume(@org.springframework.data.repository.query.Param("tokenHash") String tokenHash,
                @org.springframework.data.repository.query.Param("now") java.time.LocalDateTime now);
}

package com.orvix.api.admin;

import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.incident.entity.Incident;
import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.MentorApprovalStatus;
import com.orvix.api.mentorship.entity.SessionStatus;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.repository.Repository;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.UUID;

/** Read-only admin console queries, separate from the main repository (see AdminUserService). */
public interface AdminUserQueries extends Repository<User, UUID>, JpaSpecificationExecutor<User> {
    long count();
    long countByEmailVerifiedTrue();
    long countBySuspendedAtIsNotNull();
    long countByCreatedAtAfter(LocalDateTime after);
    long countByRole(Role role);
}

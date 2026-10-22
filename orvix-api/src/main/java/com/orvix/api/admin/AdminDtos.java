package com.orvix.api.admin;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** Response and request shapes of the admin console API. */
public final class AdminDtos {

    private AdminDtos() {
    }

    public record UserRow(UUID id, String email, String firstName, String lastName, String role,
                          boolean emailVerified, boolean suspended, LocalDateTime createdAt) {}

    public record UserDetail(UserRow user, OffsetDateTime suspendedAt, String suspendedReason,
                             LocalDateTime lastSignInAt, String githubUsername,
                             long mentorRepliesThisMonth, long mentorCostMicrosAllTime,
                             long sessionsBookedAsEngineer, long incidentsStarted,
                             String proSource, OffsetDateTime proUntil,
                             List<AuditRow> recentActivity, List<AuditRow> adminActions) {}

    public record AuditRow(UUID id, LocalDateTime createdAt, UUID actorId, String actorEmail, String event,
                           String targetType, UUID targetId, String details, String ipAddress) {}

    public record SessionRow(UUID id, String status, OffsetDateTime scheduledStart, OffsetDateTime scheduledEnd,
                             String topic, UUID engineerId, String engineerName, String engineerEmail,
                             UUID mentorProfileId, String mentorName, boolean meetingStarted,
                             Long priceMinor, String paymentStatus) {}

    public record TopMentorUser(UUID userId, String email, long replies, long costMicros) {}

    public record Overview(
            long usersTotal, long usersVerified, long usersSuspended, long newUsersLast7Days, long newUsersLast30Days,
            long activeUsersLast7Days, java.util.Map<String, Long> usersByRole,
            long mentorRepliesThisMonth, long mentorCostMicrosThisMonth, long mentorActiveEngineersThisMonth,
            List<TopMentorUser> topMentorUsersThisMonth,
            long sessionsUpcoming, long sessionsCompletedLast30Days, long sessionsCancelledLast30Days,
            long mentorProfilesPending) {}

    public record ChangeRoleRequest(String role) {}

    public record ReasonRequest(String reason) {}
}

package com.orvix.api.admin;

import com.orvix.api.admin.AdminDtos.AuditRow;
import com.orvix.api.admin.AdminDtos.UserDetail;
import com.orvix.api.admin.AdminDtos.UserRow;
import com.orvix.api.audit.entity.AuditLog;
import com.orvix.api.audit.repository.AuditLogRepository;
import com.orvix.api.audit.service.AuditService;
import com.orvix.api.common.PageResponse;
import com.orvix.api.github.repository.GitHubConnectionRepository;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.RefreshTokenRepository;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.identity.service.IdentityService;
import com.orvix.api.mentor.repository.MentorUsageRepository;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

/** Users in the admin console: search, details, and account actions. Every action is audited. */
@Service
public class AdminUserService {

    static final List<String> SIGN_IN_EVENTS = List.of("Login Success", "GITHUB_LOGIN");
    static final int MAX_REASON = 500;

    private final AdminAccess access;
    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final AuditLogRepository auditLogRepository;
    private final AuditService auditService;
    private final IdentityService identityService;
    private final GitHubConnectionRepository gitHubConnectionRepository;
    private final MentorUsageRepository mentorUsageRepository;
    private final com.orvix.api.billing.repository.SubscriptionRepository subscriptionRepository;
    // Admin-only queries live in their own repositories: several unit tests implement the main
    // repositories by hand, and admin reporting should not force changes on them.
    private final AdminUserQueries userQueries;
    private final AdminSessionQueries sessionQueries;
    private final AdminIncidentQueries incidentQueries;

    public AdminUserService(AdminAccess access, UserRepository userRepository, RefreshTokenRepository refreshTokenRepository,
                            AuditLogRepository auditLogRepository, AuditService auditService, IdentityService identityService,
                            GitHubConnectionRepository gitHubConnectionRepository, MentorUsageRepository mentorUsageRepository,
                            AdminUserQueries userQueries, AdminSessionQueries sessionQueries,
                            AdminIncidentQueries incidentQueries,
                            com.orvix.api.billing.repository.SubscriptionRepository subscriptionRepository) {
        this.access = access;
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.auditLogRepository = auditLogRepository;
        this.auditService = auditService;
        this.identityService = identityService;
        this.gitHubConnectionRepository = gitHubConnectionRepository;
        this.mentorUsageRepository = mentorUsageRepository;
        this.userQueries = userQueries;
        this.sessionQueries = sessionQueries;
        this.incidentQueries = incidentQueries;
        this.subscriptionRepository = subscriptionRepository;
    }

    /**
     * @param q      matches email, first or last name (case-insensitive substring)
     * @param role   a role name, or null for all
     * @param status "active", "suspended", "unverified", or null for all
     */
    @Transactional(readOnly = true)
    public PageResponse<UserRow> search(UUID adminId, String q, String role, String status, int page, int size) {
        access.requireAdmin(adminId);
        Role roleFilter = parseRole(role, true);
        Specification<User> spec = (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();
            if (q != null && !q.isBlank()) {
                String like = "%" + q.trim().toLowerCase(Locale.ROOT).replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                where.add(cb.or(
                        cb.like(cb.lower(root.get("email")), like, '\\'),
                        cb.like(cb.lower(cb.coalesce(root.get("firstName"), "")), like, '\\'),
                        cb.like(cb.lower(cb.coalesce(root.get("lastName"), "")), like, '\\')));
            }
            if (roleFilter != null) where.add(cb.equal(root.get("role"), roleFilter));
            if (status != null && !status.isBlank()) {
                switch (status) {
                    case "suspended" -> where.add(cb.isNotNull(root.get("suspendedAt")));
                    case "active" -> where.add(cb.isNull(root.get("suspendedAt")));
                    case "unverified" -> where.add(cb.isFalse(root.get("emailVerified")));
                    default -> throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown status filter.");
                }
            }
            return cb.and(where.toArray(Predicate[]::new));
        };
        PageRequest pageRequest = PageRequest.of(PageResponse.page(page), PageResponse.size(size),
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by("id")));
        return PageResponse.of(userQueries.findAll(spec, pageRequest), AdminUserService::row);
    }

    @Transactional(readOnly = true)
    public UserDetail detail(UUID adminId, UUID userId) {
        access.requireAdmin(adminId);
        User user = load(userId);
        OffsetDateTime monthStart = OffsetDateTime.now(ZoneOffset.UTC)
                .withDayOfMonth(1).withHour(0).withMinute(0).withSecond(0).withNano(0);
        var lastSignIn = auditLogRepository.findFirstByUserIdAndEventInOrderByCreatedAtDesc(userId, SIGN_IN_EVENTS)
                .map(AuditLog::getCreatedAt).orElse(null);
        String github = gitHubConnectionRepository.findByUserId(userId).map(c -> c.getGithubUsername()).orElse(null);

        PageRequest ten = PageRequest.of(0, 10, Sort.by(Sort.Direction.DESC, "createdAt"));
        Specification<AuditLog> byUser = (root, query, cb) -> cb.equal(root.get("userId"), userId);
        Specification<AuditLog> aboutUser = (root, query, cb) -> cb.and(
                cb.equal(root.get("targetType"), "USER"), cb.equal(root.get("targetId"), userId));
        List<AuditLog> activity = auditLogRepository.findAll(byUser, ten).getContent();
        List<AuditLog> adminActions = auditLogRepository.findAll(aboutUser, ten).getContent();
        var pro = subscriptionRepository.findByUserId(userId).filter(s -> s.isPro(OffsetDateTime.now())).orElse(null);

        return new UserDetail(row(user), user.getSuspendedAt(), user.getSuspendedReason(), lastSignIn, github,
                mentorUsageRepository.countByUserIdAndCreatedAtGreaterThanEqual(userId, monthStart),
                mentorUsageRepository.sumCostMicrosByUserId(userId),
                sessionQueries.countByEngineerId(userId),
                incidentQueries.countByUserId(userId),
                pro == null ? null : pro.getProvider().name(), pro == null ? null : pro.getCurrentPeriodEnd(),
                auditRows(activity), auditRows(adminActions));
    }

    @Transactional
    public UserRow changeRole(UUID adminId, UUID userId, String role) {
        access.requireAdmin(adminId);
        User user = load(userId);
        notSelf(adminId, userId, "You cannot change your own role.");
        Role newRole = parseRole(role, false);
        Role oldRole = user.getRole();
        if (oldRole == newRole) return row(user);
        user.setRole(newRole);
        // Every access token issued under the old role stops working on the next request.
        user.bumpTokenVersion();
        userRepository.save(user);
        auditService.logAdminAction(adminId, "Role Changed", "USER", userId, user.getEmail() + ": " + oldRole + " -> " + newRole);
        return row(user);
    }

    @Transactional
    public UserRow suspend(UUID adminId, UUID userId, String reason) {
        access.requireAdmin(adminId);
        User user = load(userId);
        notSelf(adminId, userId, "You cannot suspend your own account.");
        String why = reason == null ? "" : reason.trim();
        if (why.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Record why the account is suspended.");
        if (why.length() > MAX_REASON) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The reason must be at most " + MAX_REASON + " characters.");
        }
        if (user.isSuspended()) throw new ResponseStatusException(HttpStatus.CONFLICT, "The account is already suspended.");
        user.suspend(why);
        userRepository.save(user);
        refreshTokenRepository.revokeAllForUser(userId);
        auditService.logAdminAction(adminId, "User Suspended", "USER", userId, user.getEmail() + ": " + why);
        return row(user);
    }

    @Transactional
    public UserRow reinstate(UUID adminId, UUID userId) {
        access.requireAdmin(adminId);
        User user = load(userId);
        if (!user.isSuspended()) throw new ResponseStatusException(HttpStatus.CONFLICT, "The account is not suspended.");
        user.reinstate();
        userRepository.save(user);
        auditService.logAdminAction(adminId, "User Reinstated", "USER", userId, user.getEmail());
        return row(user);
    }

    /** Ends every session: access tokens stop working on the next request and refresh tokens are revoked. */
    @Transactional
    public void signOutEverywhere(UUID adminId, UUID userId) {
        access.requireAdmin(adminId);
        User user = load(userId);
        user.bumpTokenVersion();
        userRepository.save(user);
        int revoked = refreshTokenRepository.revokeAllForUser(userId);
        auditService.logAdminAction(adminId, "User Signed Out Everywhere", "USER", userId,
                user.getEmail() + " (" + revoked + " session" + (revoked == 1 ? "" : "s") + " revoked)");
    }

    @Transactional
    public void resendVerification(UUID adminId, UUID userId) {
        access.requireAdmin(adminId);
        User user = load(userId);
        if (user.isEmailVerified()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This email address is already verified.");
        }
        identityService.resendVerificationEmail(user.getEmail());
        auditService.logAdminAction(adminId, "Verification Email Resent", "USER", userId, user.getEmail());
    }

    List<AuditRow> auditRows(List<AuditLog> logs) {
        List<UUID> actorIds = logs.stream().map(AuditLog::getUserId).filter(java.util.Objects::nonNull).distinct().toList();
        Map<UUID, String> emails = userRepository.findAllById(actorIds).stream()
                .collect(Collectors.toMap(User::getId, User::getEmail));
        return logs.stream().map(l -> new AuditRow(l.getId(), l.getCreatedAt(), l.getUserId(),
                l.getUserId() == null ? null : emails.get(l.getUserId()), l.getEvent(),
                l.getTargetType(), l.getTargetId(), l.getDetails(), l.getIpAddress())).toList();
    }

    static UserRow row(User u) {
        return new UserRow(u.getId(), u.getEmail(), u.getFirstName(), u.getLastName(), u.getRole().name(),
                u.isEmailVerified(), u.isSuspended(), u.getCreatedAt());
    }

    private User load(UUID userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
    }

    private static void notSelf(UUID adminId, UUID userId, String message) {
        // Prevents an admin from locking themselves (and possibly everyone) out by accident.
        if (adminId.equals(userId)) throw new ResponseStatusException(HttpStatus.CONFLICT, message);
    }

    private static Role parseRole(String role, boolean optional) {
        if (role == null || role.isBlank()) {
            if (optional) return null;
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown role.");
        }
        try {
            return Role.valueOf(role.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown role.");
        }
    }
}

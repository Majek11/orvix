package com.orvix.api.admin;

import com.orvix.api.admin.AdminDtos.AuditRow;
import com.orvix.api.admin.AdminDtos.Overview;
import com.orvix.api.admin.AdminDtos.SessionRow;
import com.orvix.api.admin.AdminDtos.TopMentorUser;
import com.orvix.api.audit.entity.AuditLog;
import com.orvix.api.audit.repository.AuditLogRepository;
import com.orvix.api.audit.service.AuditService;
import com.orvix.api.common.PageResponse;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentor.repository.MentorUsageRepository;
import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.MentorApprovalStatus;
import com.orvix.api.mentorship.entity.SessionStatus;
import com.orvix.api.mentorship.repository.BookedMentorSessionRepository;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import com.orvix.api.timeline.service.TimelineService;
import jakarta.persistence.criteria.Predicate;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/** Admin console: platform overview, mentor sessions and the audit log. */
@Service
public class AdminActivityService {

    private static final Logger log = LoggerFactory.getLogger(AdminActivityService.class);
    private static final Set<SessionStatus> CANCELLABLE = Set.of(SessionStatus.PENDING, SessionStatus.SCHEDULED);

    private final AdminAccess access;
    private final UserRepository userRepository;
    private final AuditLogRepository auditLogRepository;
    private final AuditService auditService;
    private final AdminUserService adminUserService;
    private final MentorUsageRepository mentorUsageRepository;
    private final BookedMentorSessionRepository sessionRepository;
    private final HumanMentorProfileRepository profileRepository;
    private final TimelineService timelineService;
    private final com.orvix.api.billing.service.SessionPaymentService sessionPayments;
    private final AdminUserQueries userQueries;
    private final AdminSessionQueries sessionQueries;
    private final AdminMentorProfileQueries profileQueries;

    public AdminActivityService(AdminAccess access, UserRepository userRepository, AuditLogRepository auditLogRepository,
                                AuditService auditService, AdminUserService adminUserService,
                                MentorUsageRepository mentorUsageRepository, BookedMentorSessionRepository sessionRepository,
                                HumanMentorProfileRepository profileRepository, TimelineService timelineService,
                                AdminUserQueries userQueries, AdminSessionQueries sessionQueries,
                                AdminMentorProfileQueries profileQueries,
                                com.orvix.api.billing.service.SessionPaymentService sessionPayments) {
        this.sessionPayments = sessionPayments;
        this.access = access;
        this.userRepository = userRepository;
        this.auditLogRepository = auditLogRepository;
        this.auditService = auditService;
        this.adminUserService = adminUserService;
        this.mentorUsageRepository = mentorUsageRepository;
        this.sessionRepository = sessionRepository;
        this.profileRepository = profileRepository;
        this.timelineService = timelineService;
        this.userQueries = userQueries;
        this.sessionQueries = sessionQueries;
        this.profileQueries = profileQueries;
    }

    @Transactional(readOnly = true)
    public Overview overview(UUID adminId) {
        access.requireAdmin(adminId);
        LocalDateTime now = LocalDateTime.now();
        OffsetDateTime nowUtc = OffsetDateTime.now(ZoneOffset.UTC);
        OffsetDateTime monthStart = nowUtc.withDayOfMonth(1).withHour(0).withMinute(0).withSecond(0).withNano(0);

        Map<String, Long> byRole = new LinkedHashMap<>();
        for (Role role : Role.values()) byRole.put(role.name(), userQueries.countByRole(role));

        List<Object[]> top = mentorUsageRepository.topUsersSince(monthStart, PageRequest.of(0, 5));
        Map<UUID, String> emails = emails(top.stream().map(r -> (UUID) r[0]).toList());
        List<TopMentorUser> topUsers = top.stream()
                .map(r -> new TopMentorUser((UUID) r[0], emails.get((UUID) r[0]), ((Number) r[1]).longValue(), ((Number) r[2]).longValue()))
                .toList();

        return new Overview(
                userQueries.count(), userQueries.countByEmailVerifiedTrue(), userQueries.countBySuspendedAtIsNotNull(),
                userQueries.countByCreatedAtAfter(now.minusDays(7)), userQueries.countByCreatedAtAfter(now.minusDays(30)),
                auditLogRepository.countDistinctUsersByEventInAndCreatedAtAfter(AdminUserService.SIGN_IN_EVENTS, now.minusDays(7)),
                byRole,
                mentorUsageRepository.countByCreatedAtGreaterThanEqual(monthStart),
                mentorUsageRepository.sumCostMicrosSince(monthStart),
                mentorUsageRepository.countDistinctUsersSince(monthStart),
                topUsers,
                sessionQueries.countByStatusAndScheduledStartAfter(SessionStatus.SCHEDULED, nowUtc),
                sessionQueries.countByStatusAndUpdatedAtAfter(SessionStatus.COMPLETED, nowUtc.minusDays(30)),
                sessionQueries.countByStatusAndUpdatedAtAfter(SessionStatus.CANCELLED, nowUtc.minusDays(30)),
                profileQueries.countByApprovalStatus(MentorApprovalStatus.PENDING));
    }

    /** @param status a session status, "upcoming" (scheduled from now on), or null for all */
    @Transactional(readOnly = true)
    public PageResponse<SessionRow> sessions(UUID adminId, String status, int page, int size) {
        access.requireAdmin(adminId);
        OffsetDateTime now = OffsetDateTime.now();
        Specification<BookedMentorSession> spec = (root, query, cb) -> {
            if (status == null || status.isBlank()) return cb.conjunction();
            if ("upcoming".equals(status)) {
                return cb.and(root.get("status").in(CANCELLABLE), cb.greaterThan(root.get("scheduledEnd"), now));
            }
            try {
                return cb.equal(root.get("status"), SessionStatus.valueOf(status));
            } catch (IllegalArgumentException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown session status.");
            }
        };
        Sort sort = "upcoming".equals(status)
                ? Sort.by(Sort.Direction.ASC, "scheduledStart")
                : Sort.by(Sort.Direction.DESC, "scheduledStart");
        Page<BookedMentorSession> result = sessionQueries.findAll(spec,
                PageRequest.of(PageResponse.page(page), PageResponse.size(size), sort.and(Sort.by("id"))));

        Map<UUID, HumanMentorProfile> profiles = profileRepository.findAllById(
                        result.getContent().stream().map(BookedMentorSession::getMentorId).distinct().toList())
                .stream().collect(Collectors.toMap(HumanMentorProfile::getId, Function.identity()));
        List<UUID> userIds = new ArrayList<>(result.getContent().stream().map(BookedMentorSession::getEngineerId).toList());
        profiles.values().forEach(p -> userIds.add(p.getUserId()));
        Map<UUID, User> users = userRepository.findAllById(userIds.stream().filter(Objects::nonNull).distinct().toList())
                .stream().collect(Collectors.toMap(User::getId, Function.identity()));

        return PageResponse.of(result, s -> {
            User engineer = users.get(s.getEngineerId());
            HumanMentorProfile profile = profiles.get(s.getMentorId());
            User mentor = profile == null ? null : users.get(profile.getUserId());
            return new SessionRow(s.getId(), s.getStatus().name(), s.getScheduledStart(), s.getScheduledEnd(), s.getTopic(),
                    s.getEngineerId(), AdminAccess.displayName(engineer), engineer == null ? null : engineer.getEmail(),
                    s.getMentorId(), AdminAccess.displayName(mentor), s.getMeetingStartedAt() != null,
                    s.getPriceMinor(), s.getPaymentStatus().name());
        });
    }

    /** Cancels a pending or scheduled session that has not started. Both people see it on their timeline. */
    @Transactional
    public void cancelSession(UUID adminId, UUID sessionId, String reason) {
        access.requireAdmin(adminId);
        String why = reason == null ? "" : reason.trim();
        if (why.isEmpty()) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Record why the session is cancelled.");
        if (why.length() > AdminUserService.MAX_REASON) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The reason must be at most " + AdminUserService.MAX_REASON + " characters.");
        }
        BookedMentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found."));
        if (!CANCELLABLE.contains(session.getStatus())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Only pending or scheduled sessions can be cancelled.");
        }
        if (session.getMeetingStartedAt() != null) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This session's meeting has already started.");
        }
        session.setStatus(SessionStatus.CANCELLED);
        if (session.awaitingPayment()) session.setPaymentStatus(BookedMentorSession.PaymentStatus.EXPIRED);
        session.setUpdatedAt(OffsetDateTime.now());
        sessionRepository.save(session);
        boolean refund = session.getPaymentStatus() == BookedMentorSession.PaymentStatus.PAID;
        if (refund) sessionPayments.refundAfterCommit(sessionId);
        try {
            timelineService.recordEvent(session.getEngineerId(), "MENTOR_SESSION_CANCELLED", session.getId());
            profileRepository.findById(session.getMentorId())
                    .ifPresent(p -> timelineService.recordEvent(p.getUserId(), "MENTOR_SESSION_CANCELLED", session.getId()));
        } catch (RuntimeException e) {
            log.warn("[Admin] Could not record the cancellation of session {} on timelines: {}", sessionId, e.getClass().getSimpleName());
        }
        auditService.logAdminAction(adminId, "Session Cancelled", "SESSION", sessionId,
                (session.getTopic() == null ? "" : session.getTopic() + ": ") + why + (refund ? " (refunded in full)" : ""));
    }

    /**
     * @param actorId  only entries by this user
     * @param targetId only entries about this target
     * @param event    case-insensitive substring of the event name
     */
    @Transactional(readOnly = true)
    public PageResponse<AuditRow> audit(UUID adminId, UUID actorId, UUID targetId, String event, boolean adminOnly,
                                        int page, int size) {
        access.requireAdmin(adminId);
        Specification<AuditLog> spec = (root, query, cb) -> {
            List<Predicate> where = new ArrayList<>();
            if (actorId != null) where.add(cb.equal(root.get("userId"), actorId));
            if (targetId != null) where.add(cb.equal(root.get("targetId"), targetId));
            if (adminOnly) where.add(cb.isNotNull(root.get("targetType")));
            if (event != null && !event.isBlank()) {
                String like = "%" + event.trim().toLowerCase().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%";
                where.add(cb.like(cb.lower(root.get("event")), like, '\\'));
            }
            return cb.and(where.toArray(Predicate[]::new));
        };
        Page<AuditLog> result = auditLogRepository.findAll(spec, PageRequest.of(PageResponse.page(page), PageResponse.size(size),
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by("id"))));
        List<AuditRow> rows = adminUserService.auditRows(result.getContent());
        return new PageResponse<>(rows, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    private Map<UUID, String> emails(List<UUID> ids) {
        return userRepository.findAllById(ids).stream().collect(Collectors.toMap(User::getId, User::getEmail));
    }
}

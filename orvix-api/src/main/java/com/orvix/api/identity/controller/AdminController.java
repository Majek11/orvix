package com.orvix.api.identity.controller;

import com.orvix.api.admin.AdminActivityService;
import com.orvix.api.admin.AdminDtos.AuditRow;
import com.orvix.api.admin.AdminDtos.ChangeRoleRequest;
import com.orvix.api.admin.AdminDtos.Overview;
import com.orvix.api.admin.AdminDtos.ReasonRequest;
import com.orvix.api.admin.AdminDtos.SessionRow;
import com.orvix.api.admin.AdminDtos.UserDetail;
import com.orvix.api.admin.AdminDtos.UserRow;
import com.orvix.api.admin.AdminUserService;
import com.orvix.api.common.PageResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * The admin console API. Every endpoint requires the ADMIN role here and again, against the
 * database, in the service layer. Mentor approvals and integrations have their own controllers.
 */
@RestController
@RequestMapping("/api/v1/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminUserService users;
    private final AdminActivityService activity;
    private final com.orvix.api.admin.AdminFunnelService funnel;

    public AdminController(AdminUserService users, AdminActivityService activity, com.orvix.api.admin.AdminFunnelService funnel) {
        this.users = users;
        this.activity = activity;
        this.funnel = funnel;
    }

    @GetMapping("/overview")
    public Overview overview(@AuthenticationPrincipal String adminId) {
        return activity.overview(id(adminId));
    }

    /** Where engineers who signed up in the last {@code days} days (0 = all time) drop off. */
    @GetMapping("/funnel")
    public com.orvix.api.admin.AdminFunnelService.Funnel funnel(@AuthenticationPrincipal String adminId,
                                                                @RequestParam(defaultValue = "30") int days) {
        return funnel.funnel(id(adminId), days);
    }

    @GetMapping("/users")
    public PageResponse<UserRow> listUsers(@AuthenticationPrincipal String adminId,
                                           @RequestParam(required = false) String q,
                                           @RequestParam(required = false) String role,
                                           @RequestParam(required = false) String status,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "25") int size) {
        return users.search(id(adminId), q, role, status, page, size);
    }

    @GetMapping("/users/{userId}")
    public UserDetail user(@AuthenticationPrincipal String adminId, @PathVariable UUID userId) {
        return users.detail(id(adminId), userId);
    }

    @PutMapping("/users/{userId}/role")
    public ResponseEntity<Void> changeRole(@AuthenticationPrincipal String adminId, @PathVariable UUID userId,
                                           @RequestBody ChangeRoleRequest request) {
        users.changeRole(id(adminId), userId, request.role());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/users/{userId}/suspend")
    public UserRow suspend(@AuthenticationPrincipal String adminId, @PathVariable UUID userId,
                           @RequestBody ReasonRequest request) {
        return users.suspend(id(adminId), userId, request.reason());
    }

    @PostMapping("/users/{userId}/reinstate")
    public UserRow reinstate(@AuthenticationPrincipal String adminId, @PathVariable UUID userId) {
        return users.reinstate(id(adminId), userId);
    }

    @PostMapping("/users/{userId}/sign-out")
    public ResponseEntity<Void> signOut(@AuthenticationPrincipal String adminId, @PathVariable UUID userId) {
        users.signOutEverywhere(id(adminId), userId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/users/{userId}/resend-verification")
    public ResponseEntity<Void> resendVerification(@AuthenticationPrincipal String adminId, @PathVariable UUID userId) {
        users.resendVerification(id(adminId), userId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/sessions")
    public PageResponse<SessionRow> sessions(@AuthenticationPrincipal String adminId,
                                             @RequestParam(required = false) String status,
                                             @RequestParam(defaultValue = "0") int page,
                                             @RequestParam(defaultValue = "25") int size) {
        return activity.sessions(id(adminId), status, page, size);
    }

    @PostMapping("/sessions/{sessionId}/cancel")
    public ResponseEntity<Void> cancelSession(@AuthenticationPrincipal String adminId, @PathVariable UUID sessionId,
                                              @RequestBody ReasonRequest request) {
        activity.cancelSession(id(adminId), sessionId, request.reason());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/audit")
    public PageResponse<AuditRow> audit(@AuthenticationPrincipal String adminId,
                                        @RequestParam(required = false) UUID actorId,
                                        @RequestParam(required = false) UUID targetId,
                                        @RequestParam(required = false) String event,
                                        @RequestParam(defaultValue = "false") boolean adminOnly,
                                        @RequestParam(defaultValue = "0") int page,
                                        @RequestParam(defaultValue = "50") int size) {
        return activity.audit(id(adminId), actorId, targetId, event, adminOnly, page, size);
    }

    private static UUID id(String principal) {
        return UUID.fromString(principal);
    }
}

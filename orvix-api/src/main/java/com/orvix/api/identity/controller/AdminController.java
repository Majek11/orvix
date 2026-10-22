package com.orvix.api.identity.controller;

import com.orvix.api.audit.entity.AuditLog;
import com.orvix.api.audit.repository.AuditLogRepository;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.audit.service.AuditService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

/**
 * Administrative endpoints — protected by ADMIN role.
 * Demonstrates method-level @PreAuthorize authorization.
 */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminController {

    private final UserRepository userRepository;
    private final AuditLogRepository auditLogRepository;
    private final AuditService auditService;

    public AdminController(UserRepository userRepository,
                           AuditLogRepository auditLogRepository,
                           AuditService auditService) {
        this.userRepository = userRepository;
        this.auditLogRepository = auditLogRepository;
        this.auditService = auditService;
    }

    /**
     * List all users — ADMIN only.
     */
    @GetMapping("/users")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<UserSummary>> listUsers() {
        List<UserSummary> users = userRepository.findAll().stream()
                .map(u -> new UserSummary(u.getId(), u.getEmail(), u.getRole().name(), u.getCreatedAt().toString()))
                .toList();
        return ResponseEntity.ok(users);
    }

    /**
     * Change a user's role — ADMIN only.
     */
    @PutMapping("/users/{userId}/role")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> changeRole(
            @PathVariable UUID userId,
            @RequestBody ChangeRoleRequest request,
            @AuthenticationPrincipal String adminId) {

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "User not found"));
        if (user.getId().toString().equals(adminId)) {
            // Prevents an admin from locking themselves (and possibly everyone) out by accident.
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT,
                    "You cannot change your own role.");
        }

        Role newRole;
        try {
            newRole = Role.valueOf(request.role());
        } catch (IllegalArgumentException | NullPointerException e) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "Unknown role.");
        }
        user.setRole(newRole);
        // Every access token issued under the old role stops working on the next request.
        user.bumpTokenVersion();
        userRepository.save(user);

        auditService.logEvent(UUID.fromString(adminId), "Role Changed", null, null);

        return ResponseEntity.noContent().build();
    }

    /**
     * View audit logs — ADMIN only.
     */
    @GetMapping("/audit-logs")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<List<AuditLogSummary>> getAuditLogs(
            @RequestParam(defaultValue = "100") int limit) {
        List<AuditLogSummary> logs = auditLogRepository.findTopByOrderByCreatedAtDesc(limit).stream()
                .map(l -> new AuditLogSummary(
                        l.getId(), l.getUserId(), l.getEvent(),
                        l.getIpAddress(), l.getCreatedAt().toString()))
                .toList();
        return ResponseEntity.ok(logs);
    }

    // ── DTOs ──────────────────────────────────────────────────────────────────

    public record UserSummary(UUID id, String email, String role, String createdAt) {}
    public record ChangeRoleRequest(String role) {}
    public record AuditLogSummary(UUID id, UUID userId, String event, String ipAddress, String createdAt) {}
}

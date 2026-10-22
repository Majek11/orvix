package com.orvix.api.audit.service;

import com.orvix.api.audit.entity.AuditLog;
import com.orvix.api.audit.repository.AuditLogRepository;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.stereotype.Service;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class AuditService {

    private final AuditLogRepository auditLogRepository;

    public AuditService(AuditLogRepository auditLogRepository) {
        this.auditLogRepository = auditLogRepository;
    }

    public void logEvent(UUID userId, String event) {
        logEvent(userId, event, null, null);
    }

    public void logEvent(UUID userId, String event, String details) {
        logEvent(userId, event + (details != null ? ": " + details : ""), null, null);
    }

    public void logEvent(UUID userId, String event, String ipAddress, String userAgent) {
        auditLogRepository.save(build(userId, event, ipAddress, userAgent));
    }

    /**
     * An action an administrator took on something: {@code targetType} names what (USER,
     * MENTOR_PROFILE, SESSION, INTEGRATION) and {@code details} says what changed, in plain words.
     */
    public void logAdminAction(UUID adminId, String event, String targetType, UUID targetId, String details) {
        AuditLog entry = build(adminId, event, null, null);
        entry.setTarget(targetType, targetId, details);
        auditLogRepository.save(entry);
    }

    private AuditLog build(UUID userId, String event, String ipAddress, String userAgent) {
        if (ipAddress == null || userAgent == null) {
            try {
                ServletRequestAttributes attributes = (ServletRequestAttributes) RequestContextHolder.getRequestAttributes();
                if (attributes != null) {
                    HttpServletRequest request = attributes.getRequest();
                    if (ipAddress == null) ipAddress = request.getRemoteAddr();
                    if (userAgent == null) userAgent = request.getHeader("User-Agent");
                }
            } catch (Exception e) {
                // Ignore if we're not in a web context
            }
        }

        AuditLog auditLog = new AuditLog(
            UUID.randomUUID(),
            userId,
            event,
            ipAddress,
            userAgent,
            LocalDateTime.now()
        );
        return auditLog;
    }
}

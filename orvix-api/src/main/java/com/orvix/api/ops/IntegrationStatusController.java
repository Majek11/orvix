package com.orvix.api.ops;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.util.List;
import java.util.UUID;

/**
 * Integration status for administrators: is each external service configured, and does the real
 * service accept the configuration? Used after plugging in production credentials. Never returns secrets.
 */
@RestController
@RequestMapping("/api/v1/admin/integrations")
@PreAuthorize("hasRole('ADMIN')")
public class IntegrationStatusController {

    private final IntegrationStatusService service;

    public IntegrationStatusController(IntegrationStatusService service) {
        this.service = service;
    }

    @GetMapping
    public List<IntegrationStatus> list(@AuthenticationPrincipal String adminId) {
        return service.report(UUID.fromString(adminId), apiBaseUrl());
    }

    @PostMapping("/{key}/check")
    public IntegrationStatus check(@AuthenticationPrincipal String adminId, @PathVariable String key) {
        return service.check(UUID.fromString(adminId), key, apiBaseUrl());
    }

    /** Sends one email to the calling administrator's own address. */
    @PostMapping("/email/test")
    public IntegrationStatus testEmail(@AuthenticationPrincipal String adminId) {
        return service.sendTestEmail(UUID.fromString(adminId), apiBaseUrl());
    }

    /**
     * The API's public base URL as this request reached it (the web app's proxy calls the API by its
     * real host; X-Forwarded-Proto is honoured in production). Used to show webhook URLs to configure.
     */
    private static String apiBaseUrl() {
        return ServletUriComponentsBuilder.fromCurrentContextPath().build().toUriString();
    }
}

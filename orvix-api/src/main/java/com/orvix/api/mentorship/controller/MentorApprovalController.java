package com.orvix.api.mentorship.controller;

import com.orvix.api.mentorship.dto.HumanMentorResponse;
import com.orvix.api.mentorship.entity.MentorApprovalStatus;
import com.orvix.api.mentorship.service.MentorApprovalService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.UUID;

/** Administrator review of mentor profiles (curated mentors). */
@RestController
@RequestMapping("/api/v1/admin/mentors")
@PreAuthorize("hasRole('ADMIN')")
public class MentorApprovalController {

    private final MentorApprovalService approvalService;

    public MentorApprovalController(MentorApprovalService approvalService) {
        this.approvalService = approvalService;
    }

    @GetMapping
    public List<HumanMentorResponse> list(@AuthenticationPrincipal String adminId,
                                          @RequestParam(defaultValue = "PENDING") String status) {
        MentorApprovalStatus parsed;
        try {
            parsed = MentorApprovalStatus.valueOf(status);
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Unknown status.");
        }
        return approvalService.list(UUID.fromString(adminId), parsed);
    }

    @PostMapping("/{profileId}/approve")
    public HumanMentorResponse approve(@AuthenticationPrincipal String adminId, @PathVariable UUID profileId,
                                       @RequestBody(required = false) Map<String, String> body) {
        return approvalService.approve(UUID.fromString(adminId), profileId, body != null ? body.get("note") : null);
    }

    @PostMapping("/{profileId}/reject")
    public HumanMentorResponse reject(@AuthenticationPrincipal String adminId, @PathVariable UUID profileId,
                                      @RequestBody(required = false) Map<String, String> body) {
        return approvalService.reject(UUID.fromString(adminId), profileId, body != null ? body.get("note") : null);
    }

    @PostMapping("/{profileId}/suspend")
    public HumanMentorResponse suspend(@AuthenticationPrincipal String adminId, @PathVariable UUID profileId,
                                       @RequestBody(required = false) Map<String, String> body) {
        return approvalService.suspend(UUID.fromString(adminId), profileId, body != null ? body.get("note") : null);
    }
}

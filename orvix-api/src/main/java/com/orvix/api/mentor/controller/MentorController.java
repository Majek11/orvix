package com.orvix.api.mentor.controller;

import com.orvix.api.mentor.dto.*;
import com.orvix.api.mentor.service.MentorService;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/mentor")
public class MentorController {

    private final MentorService mentorService;

    public MentorController(MentorService mentorService) {
        this.mentorService = mentorService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @PostMapping("/sessions")
    public MentorSessionResponse createOrGetSession(@RequestBody CreateMentorSessionRequest request) {
        return mentorService.createOrGetSession(getUserId(), request.assignmentId(), request.mode());
    }

    @GetMapping("/sessions/{id}")
    public MentorSessionResponse getSession(@PathVariable UUID id) {
        return mentorService.getSession(getUserId(), id);
    }

    @PostMapping("/sessions/{id}/messages")
    public MentorSessionResponse sendMessage(@PathVariable UUID id, @RequestBody MentorMessageRequest request) {
        return mentorService.sendMessage(getUserId(), id, request.content());
    }

    @PostMapping("/sessions/{id}/hints")
    public MentorHintResponse requestNextHint(@PathVariable UUID id) {
        return mentorService.requestNextHint(getUserId(), id);
    }

    @GetMapping("/sessions/assignment/{assignmentId}")
    public List<MentorSessionResponse> getAssignmentSessions(@PathVariable UUID assignmentId) {
        return mentorService.getAssignmentSessions(getUserId(), assignmentId);
    }

    @PostMapping("/incidents/{incidentId}/ask")
    public IncidentMentorResponse askAboutIncident(@PathVariable UUID incidentId, @RequestBody IncidentMentorRequest request) {
        return mentorService.askAboutIncident(getUserId(), incidentId, request);
    }

    @GetMapping("/quota")
    public MentorQuotaResponse quota() {
        return mentorService.quota(getUserId());
    }
}

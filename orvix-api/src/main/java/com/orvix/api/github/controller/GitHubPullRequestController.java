package com.orvix.api.github.controller;

import com.orvix.api.github.dto.SubmitPRRequest;
import com.orvix.api.github.dto.WorkStateResponse;
import com.orvix.api.github.service.GitHubIntegrationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/github")
public class GitHubPullRequestController {

    private final GitHubIntegrationService integrationService;

    public GitHubPullRequestController(GitHubIntegrationService integrationService) {
        this.integrationService = integrationService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @PostMapping("/assignments/{assignmentId}/pull-request")
    public ResponseEntity<WorkStateResponse> submitPullRequest(
            @PathVariable("assignmentId") UUID assignmentId,
            @Valid @RequestBody SubmitPRRequest request) {
        return ResponseEntity.ok(integrationService.submitPullRequest(getUserId(), assignmentId, request.prUrl()));
    }

    @GetMapping("/assignments/{assignmentId}/work-state")
    public ResponseEntity<WorkStateResponse> getWorkState(
            @PathVariable("assignmentId") UUID assignmentId) {
        return ResponseEntity.ok(integrationService.getWorkState(getUserId(), assignmentId));
    }
}

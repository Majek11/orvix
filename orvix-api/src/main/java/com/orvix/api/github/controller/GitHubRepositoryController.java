package com.orvix.api.github.controller;

import com.orvix.api.github.dto.ConnectRepoRequest;
import com.orvix.api.github.dto.GitHubRepoDTO;
import com.orvix.api.github.dto.WorkStateResponse;
import com.orvix.api.github.service.GitHubIntegrationService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/github")
public class GitHubRepositoryController {

    private final GitHubIntegrationService integrationService;

    public GitHubRepositoryController(GitHubIntegrationService integrationService) {
        this.integrationService = integrationService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping("/repositories")
    public ResponseEntity<List<GitHubRepoDTO>> getUserRepositories() {
        return ResponseEntity.ok(integrationService.getUserRepositories(getUserId()));
    }

    @PostMapping("/assignments/{assignmentId}/repository")
    public ResponseEntity<WorkStateResponse> connectRepository(
            @PathVariable("assignmentId") UUID assignmentId,
            @Valid @RequestBody ConnectRepoRequest request) {
        return ResponseEntity.ok(integrationService.connectRepositoryToAssignment(getUserId(), assignmentId, request.repoFullName()));
    }
}

package com.orvix.api.github.controller;

import com.orvix.api.github.dto.GitHubOAuthUrlResponse;
import com.orvix.api.github.dto.GitHubStatusResponse;
import com.orvix.api.github.service.GitHubOAuthService;
import com.orvix.api.identity.dto.LoginResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/github")
public class GitHubOAuthController {

    private final GitHubOAuthService oauthService;
    public GitHubOAuthController(GitHubOAuthService oauthService) {
        this.oauthService = oauthService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping("/login-url")
    public ResponseEntity<GitHubOAuthUrlResponse> getLoginUrl() {
        return ResponseEntity.ok(oauthService.generateLoginUrl());
    }

    @PostMapping("/login/callback")
    public ResponseEntity<LoginResponse> handleLoginCallback(@RequestBody Map<String, String> body) {
        String code = body.get("code");
        String state = body.get("state");
        return ResponseEntity.ok(oauthService.loginWithGitHub(code, state));
    }

    @GetMapping("/connect-url")
    public ResponseEntity<GitHubOAuthUrlResponse> getConnectUrl() {
        return ResponseEntity.ok(oauthService.generateAuthorizeUrl(getUserId()));
    }

    /**
     * Completes "connect GitHub". Called by the frontend's /github/callback page with the signed-in
     * user's credentials (not by GitHub's redirect directly), so the server can check that the state
     * was issued to this same user.
     */
    @PostMapping("/connect/callback")
    public ResponseEntity<GitHubStatusResponse> handleConnectCallback(@RequestBody Map<String, String> body) {
        UUID userId = getUserId();
        oauthService.handleOAuthCallback(userId, body.get("code"), body.get("state"));
        return ResponseEntity.ok(oauthService.getGitHubStatus(userId));
    }

    @GetMapping("/status")
    public ResponseEntity<GitHubStatusResponse> getStatus() {
        return ResponseEntity.ok(oauthService.getGitHubStatus(getUserId()));
    }

    @PostMapping("/disconnect")
    public ResponseEntity<Void> disconnect() {
        oauthService.disconnectGitHub(getUserId());
        return ResponseEntity.noContent().build();
    }
}

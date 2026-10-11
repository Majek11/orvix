package com.orvix.api.github.controller;

import com.orvix.api.github.dto.GitHubOAuthUrlResponse;
import com.orvix.api.github.dto.GitHubStatusResponse;
import com.orvix.api.github.service.GitHubOAuthService;
import com.orvix.api.identity.dto.LoginResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.view.RedirectView;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/github")
public class GitHubOAuthController {

    private final GitHubOAuthService oauthService;
    private final String frontendUrl;

    public GitHubOAuthController(GitHubOAuthService oauthService,
                                 @org.springframework.beans.factory.annotation.Value("${app.frontend-url:http://localhost:3000}") String frontendUrl) {
        this.oauthService = oauthService;
        this.frontendUrl = frontendUrl;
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

    @GetMapping("/oauth/callback")
    public RedirectView handleCallback(@RequestParam("code") String code,
                                       @RequestParam("state") String state) {
        oauthService.handleOAuthCallback(code, state);
        return new RedirectView(frontendUrl + "/journey?github=connected");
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

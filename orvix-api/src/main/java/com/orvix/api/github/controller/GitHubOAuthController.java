package com.orvix.api.github.controller;

import com.orvix.api.github.dto.GitHubOAuthUrlResponse;
import com.orvix.api.github.dto.GitHubStatusResponse;
import com.orvix.api.github.service.GitHubOAuthService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.view.RedirectView;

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

    @GetMapping("/connect-url")
    public ResponseEntity<GitHubOAuthUrlResponse> getConnectUrl() {
        return ResponseEntity.ok(oauthService.generateAuthorizeUrl(getUserId()));
    }

    @GetMapping("/oauth/callback")
    public RedirectView handleCallback(@RequestParam("code") String code,
                                       @RequestParam("state") String state) {
        oauthService.handleOAuthCallback(code, state);
        // Redirect back to frontend settings / journey page
        return new RedirectView("http://localhost:3000/journey?github=connected");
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

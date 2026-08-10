package com.orvix.api.github.service;

import com.orvix.api.audit.service.AuditService;
import com.orvix.api.github.dto.GitHubOAuthUrlResponse;
import com.orvix.api.github.dto.GitHubStatusResponse;
import com.orvix.api.github.entity.GitHubConnection;
import com.orvix.api.github.repository.GitHubConnectionRepository;
import com.orvix.api.github.security.TokenEncryptionService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class GitHubOAuthService {

    private final GitHubConnectionRepository connectionRepository;
    private final GitHubApiClient gitHubApiClient;
    private final TokenEncryptionService tokenEncryptionService;
    private final AuditService auditService;

    private final String clientId;
    private final String redirectUri;

    // In-memory state store (state -> Record with userId and timestamp)
    private final Map<String, OAuthState> pendingStates = new ConcurrentHashMap<>();

    private record OAuthState(UUID userId, long createdAt) {}

    public GitHubOAuthService(GitHubConnectionRepository connectionRepository,
                             GitHubApiClient gitHubApiClient,
                             TokenEncryptionService tokenEncryptionService,
                             AuditService auditService,
                             @Value("${github.client-id:orvix-dev-client-id}") String clientId,
                             @Value("${github.redirect-uri:http://localhost:8080/api/v1/github/oauth/callback}") String redirectUri) {
        this.connectionRepository = connectionRepository;
        this.gitHubApiClient = gitHubApiClient;
        this.tokenEncryptionService = tokenEncryptionService;
        this.auditService = auditService;
        this.clientId = clientId;
        this.redirectUri = redirectUri;
    }

    public GitHubOAuthUrlResponse generateAuthorizeUrl(UUID userId) {
        String state = UUID.randomUUID().toString();
        pendingStates.put(state, new OAuthState(userId, System.currentTimeMillis()));

        // Cleanup expired states (older than 10 mins)
        cleanupExpiredStates();

        String url = String.format(
            "https://github.com/login/oauth/authorize?client_id=%s&redirect_uri=%s&scope=read:user,repo&state=%s",
            clientId,
            redirectUri,
            state
        );

        return new GitHubOAuthUrlResponse(url, state);
    }

    @Transactional
    public GitHubConnection handleOAuthCallback(String code, String state) {
        OAuthState pending = pendingStates.remove(state);
        if (pending == null || (System.currentTimeMillis() - pending.createdAt()) > 600_000) {
            throw new IllegalArgumentException("Invalid or expired OAuth state parameter. Possible CSRF attempt.");
        }

        UUID userId = pending.userId();

        // 1. Exchange code for access token
        String rawToken = gitHubApiClient.exchangeCodeForToken(code);

        // 2. Fetch GitHub profile
        GitHubApiClient.GitHubUserProfile profile = gitHubApiClient.fetchUserProfile(rawToken);

        // 3. Encrypt access token before storing
        String encryptedToken = tokenEncryptionService.encrypt(rawToken);

        // 4. Save or update connection
        Optional<GitHubConnection> existing = connectionRepository.findByUserId(userId);
        GitHubConnection connection;

        if (existing.isPresent()) {
            connection = existing.get();
            connection.setAccessToken(encryptedToken);
            connection.setUpdatedAt(OffsetDateTime.now());
        } else {
            connection = new GitHubConnection(
                UUID.randomUUID(),
                userId,
                profile.id(),
                profile.login(),
                profile.avatarUrl(),
                profile.htmlUrl(),
                encryptedToken,
                "read:user,repo"
            );
        }

        GitHubConnection saved = connectionRepository.save(connection);

        // 5. Audit Log
        auditService.logEvent(userId, "GITHUB_CONNECTED", "Connected GitHub account @" + profile.login());

        return saved;
    }

    @Transactional(readOnly = true)
    public GitHubStatusResponse getGitHubStatus(UUID userId) {
        return connectionRepository.findByUserId(userId)
            .map(c -> new GitHubStatusResponse(
                true,
                c.getGithubUsername(),
                c.getAvatarUrl(),
                c.getProfileUrl(),
                c.getCreatedAt()
            ))
            .orElseGet(GitHubStatusResponse::disconnected);
    }

    @Transactional
    public void disconnectGitHub(UUID userId) {
        Optional<GitHubConnection> existing = connectionRepository.findByUserId(userId);
        if (existing.isPresent()) {
            String username = existing.get().getGithubUsername();
            connectionRepository.deleteByUserId(userId);
            auditService.logEvent(userId, "GITHUB_DISCONNECTED", "Disconnected GitHub account @" + username);
        }
    }

    @Transactional(readOnly = true)
    public String getDecryptedToken(UUID userId) {
        GitHubConnection conn = connectionRepository.findByUserId(userId)
            .orElseThrow(() -> new IllegalStateException("GitHub account is not connected."));
        return tokenEncryptionService.decrypt(conn.getAccessToken());
    }

    private void cleanupExpiredStates() {
        long now = System.currentTimeMillis();
        pendingStates.entrySet().removeIf(e -> (now - e.getValue().createdAt()) > 600_000);
    }
}

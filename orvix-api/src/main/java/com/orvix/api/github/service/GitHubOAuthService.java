package com.orvix.api.github.service;

import com.orvix.api.audit.service.AuditService;
import com.orvix.api.config.JwtService;
import com.orvix.api.github.dto.GitHubOAuthUrlResponse;
import com.orvix.api.github.dto.GitHubStatusResponse;
import com.orvix.api.github.entity.GitHubConnection;
import com.orvix.api.github.repository.GitHubConnectionRepository;
import com.orvix.api.github.security.TokenEncryptionService;
import com.orvix.api.identity.dto.LoginResponse;
import com.orvix.api.identity.entity.RefreshToken;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.RefreshTokenRepository;
import com.orvix.api.identity.repository.UserRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class GitHubOAuthService {

    private final GitHubConnectionRepository connectionRepository;
    private final GitHubApiClient gitHubApiClient;
    private final TokenEncryptionService tokenEncryptionService;
    private final AuditService auditService;
    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;

    private final String clientId;
    private final String redirectUri;
    private final String frontendUrl;

    // In-memory state store (state -> Record with userId and timestamp)
    private final Map<String, OAuthState> pendingStates = new ConcurrentHashMap<>();
    private final Map<String, Long> pendingLoginStates = new ConcurrentHashMap<>();

    private record OAuthState(UUID userId, long createdAt) {}

    public GitHubOAuthService(GitHubConnectionRepository connectionRepository,
                             GitHubApiClient gitHubApiClient,
                             TokenEncryptionService tokenEncryptionService,
                             AuditService auditService,
                             UserRepository userRepository,
                             RefreshTokenRepository refreshTokenRepository,
                             JwtService jwtService,
                             PasswordEncoder passwordEncoder,
                             @Value("${github.client-id:orvix-dev-client-id}") String clientId,
                             @Value("${github.redirect-uri:http://localhost:8080/api/v1/github/oauth/callback}") String redirectUri,
                             @Value("${app.frontend-url:http://localhost:3000}") String frontendUrl) {
        this.connectionRepository = connectionRepository;
        this.gitHubApiClient = gitHubApiClient;
        this.tokenEncryptionService = tokenEncryptionService;
        this.auditService = auditService;
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
        this.clientId = clientId;
        this.redirectUri = redirectUri;
        this.frontendUrl = frontendUrl;
    }

    public GitHubOAuthUrlResponse generateAuthorizeUrl(UUID userId) {
        String state = UUID.randomUUID().toString();
        pendingStates.put(state, new OAuthState(userId, System.currentTimeMillis()));
        cleanupExpiredStates();

        String url = String.format(
            "https://github.com/login/oauth/authorize?client_id=%s&redirect_uri=%s&scope=read:user,user:email,repo&state=%s",
            clientId,
            redirectUri,
            state
        );

        return new GitHubOAuthUrlResponse(url, state);
    }

    public GitHubOAuthUrlResponse generateLoginUrl() {
        String state = "login_" + UUID.randomUUID().toString();
        pendingLoginStates.put(state, System.currentTimeMillis());
        cleanupExpiredStates();

        // Redirect URI back to the frontend callback route. The Next.js route group "(auth)" does
        // not appear in the URL, so the actual path is "/github/callback" (not "/auth/github/callback").
        String callbackUrl = frontendUrl + "/github/callback";
        String url = String.format(
            "https://github.com/login/oauth/authorize?client_id=%s&redirect_uri=%s&scope=read:user,user:email,repo&state=%s",
            clientId,
            callbackUrl,
            state
        );

        return new GitHubOAuthUrlResponse(url, state);
    }

    @Transactional
    public LoginResponse loginWithGitHub(String code, String state) {
        Long createdAt = pendingLoginStates.remove(state);
        if (createdAt == null || (System.currentTimeMillis() - createdAt) > 600_000) {
            throw new IllegalArgumentException("Invalid or expired OAuth state parameter.");
        }

        // 1. Exchange code for access token
        String rawToken = gitHubApiClient.exchangeCodeForToken(code);

        // 2. Fetch GitHub profile
        GitHubApiClient.GitHubUserProfile profile = gitHubApiClient.fetchUserProfile(rawToken);

        // 3. Resolve user email
        String email = profile.email();
        if (email == null || email.trim().isEmpty()) {
            email = profile.login().toLowerCase() + "@users.noreply.github.com";
        } else {
            email = email.trim().toLowerCase();
        }

        // 4. Find or create user
        final String finalEmail = email;
        Optional<GitHubConnection> connectionOpt = connectionRepository.findByGithubUserId(profile.id());
        User user;

        if (connectionOpt.isPresent()) {
            user = userRepository.findById(connectionOpt.get().getUserId())
                    .orElseGet(() -> findOrCreateUserByEmail(finalEmail, profile));
        } else {
            user = findOrCreateUserByEmail(finalEmail, profile);
        }

        // 5. Connect/update GitHubConnection
        String encryptedToken = tokenEncryptionService.encrypt(rawToken);
        Optional<GitHubConnection> existing = connectionRepository.findByUserId(user.getId());
        GitHubConnection connection;

        if (existing.isPresent()) {
            connection = existing.get();
            connection.setAccessToken(encryptedToken);
            connection.setGithubUsername(profile.login());
            connection.setAvatarUrl(profile.avatarUrl());
            connection.setProfileUrl(profile.htmlUrl());
            connection.setUpdatedAt(OffsetDateTime.now());
        } else {
            connection = new GitHubConnection(
                UUID.randomUUID(),
                user.getId(),
                profile.id(),
                profile.login(),
                profile.avatarUrl(),
                profile.htmlUrl(),
                encryptedToken,
                "read:user,user:email,repo"
            );
        }
        connectionRepository.save(connection);

        // 6. Issue JWT & Refresh Token
        String token = jwtService.generateToken(user);
        RefreshToken refreshToken = createRefreshToken(user);

        auditService.logEvent(user.getId(), "GITHUB_LOGIN", "Logged in via GitHub account @" + profile.login());

        return new LoginResponse(
                token, 
                refreshToken.getToken(), 
                user.isEmailVerified(), 
                user.getFirstName(), 
                user.getLastName()
        );
    }

    private User findOrCreateUserByEmail(String email, GitHubApiClient.GitHubUserProfile profile) {
        return userRepository.findByEmail(email).orElseGet(() -> {
            String firstName = profile.name() != null && !profile.name().isEmpty() 
                    ? profile.name().split(" ")[0] 
                    : profile.login();
            String lastName = profile.name() != null && profile.name().contains(" ") 
                    ? profile.name().substring(profile.name().indexOf(" ") + 1) 
                    : "Developer";

            User newUser = new User();
            newUser.setId(UUID.randomUUID());
            newUser.setEmail(email);
            newUser.setPasswordHash(passwordEncoder.encode(UUID.randomUUID().toString()));
            newUser.setFirstName(firstName);
            newUser.setLastName(lastName);
            newUser.setEmailVerified(true); // GitHub verified!
            newUser.setRole(Role.ENGINEER);
            newUser.setCreatedAt(LocalDateTime.now());

            return userRepository.save(newUser);
        });
    }

    @Transactional
    public GitHubConnection handleOAuthCallback(String code, String state) {
        OAuthState pending = pendingStates.remove(state);
        if (pending == null || (System.currentTimeMillis() - pending.createdAt()) > 600_000) {
            throw new IllegalArgumentException("Invalid or expired OAuth state parameter. Possible CSRF attempt.");
        }

        UUID userId = pending.userId();
        String rawToken = gitHubApiClient.exchangeCodeForToken(code);
        GitHubApiClient.GitHubUserProfile profile = gitHubApiClient.fetchUserProfile(rawToken);
        String encryptedToken = tokenEncryptionService.encrypt(rawToken);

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
                "read:user,user:email,repo"
            );
        }

        GitHubConnection saved = connectionRepository.save(connection);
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

    private RefreshToken createRefreshToken(User user) {
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setId(UUID.randomUUID());
        refreshToken.setUserId(user.getId());
        refreshToken.setToken(jwtService.generateRefreshToken());
        refreshToken.setExpiresAt(LocalDateTime.now().plusSeconds(jwtService.getRefreshExpiration() / 1000));
        refreshToken.setRevoked(false);
        refreshToken.setCreatedAt(LocalDateTime.now());
        return refreshTokenRepository.save(refreshToken);
    }

    private void cleanupExpiredStates() {
        long now = System.currentTimeMillis();
        pendingStates.entrySet().removeIf(e -> (now - e.getValue().createdAt()) > 600_000);
        pendingLoginStates.entrySet().removeIf(e -> (now - e.getValue()) > 600_000);
    }
}

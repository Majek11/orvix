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
        this.frontendUrl = frontendUrl;
    }

    /** States are single-use and expire after 10 minutes; the maps are capped so they cannot be flooded. */
    static final int MAX_PENDING_STATES = 10_000;

    /**
     * Both GitHub flows (connect and login) return to the same frontend page, {frontend}/github/callback,
     * so the GitHub OAuth App needs exactly one callback URL. The state prefix tells the page which
     * flow it is completing.
     */
    private String callbackUrl() {
        return frontendUrl + "/github/callback";
    }

    public GitHubOAuthUrlResponse generateAuthorizeUrl(UUID userId) {
        cleanupExpiredStates();
        if (pendingStates.size() >= MAX_PENDING_STATES) {
            throw new IllegalStateException("Too many pending GitHub connections. Try again in a few minutes.");
        }
        String state = "connect_" + UUID.randomUUID();
        pendingStates.put(state, new OAuthState(userId, System.currentTimeMillis()));

        String url = String.format(
            "https://github.com/login/oauth/authorize?client_id=%s&redirect_uri=%s&scope=read:user,user:email,repo,workflow&state=%s",
            clientId,
            callbackUrl(),
            state
        );

        return new GitHubOAuthUrlResponse(url, state);
    }

    public GitHubOAuthUrlResponse generateLoginUrl() {
        cleanupExpiredStates();
        if (pendingLoginStates.size() >= MAX_PENDING_STATES) {
            throw new IllegalStateException("Too many pending GitHub sign-ins. Try again in a few minutes.");
        }
        String state = "login_" + UUID.randomUUID().toString();
        pendingLoginStates.put(state, System.currentTimeMillis());

        // The Next.js route group "(auth)" does not appear in the URL: the page is "/github/callback".
        String callbackUrl = callbackUrl();
        String url = String.format(
            "https://github.com/login/oauth/authorize?client_id=%s&redirect_uri=%s&scope=read:user,user:email,repo,workflow&state=%s",
            clientId,
            callbackUrl,
            state
        );

        return new GitHubOAuthUrlResponse(url, state);
    }

    @Transactional
    public LoginResponse loginWithGitHub(String code, String state) {
        if (code == null || code.isBlank() || state == null) {
            throw new IllegalArgumentException("Invalid or expired OAuth state parameter.");
        }
        Long createdAt = pendingLoginStates.remove(state);
        if (createdAt == null || (System.currentTimeMillis() - createdAt) > 600_000) {
            throw new IllegalArgumentException("Invalid or expired OAuth state parameter.");
        }

        // 1. Exchange code for access token
        String rawToken = gitHubApiClient.exchangeCodeForToken(code);

        // 2. Fetch GitHub profile
        GitHubApiClient.GitHubUserProfile profile = gitHubApiClient.fetchUserProfile(rawToken);

        // 3. Identify the Orvix user. The GitHub account id is the identity; an email is only used
        //    to find an existing Orvix account when BOTH sides have verified it (GitHub /user/emails
        //    verified primary, and the Orvix account's own email verification). Otherwise an
        //    attacker could pre-register a victim's address, or reuse a renamed GitHub login, and
        //    share the victim's account.
        Optional<GitHubConnection> connectionOpt = connectionRepository.findByGithubUserId(profile.id());
        User user = connectionOpt.flatMap(c -> userRepository.findById(c.getUserId())).orElse(null);
        String verifiedEmail = gitHubApiClient.fetchVerifiedPrimaryEmail(rawToken);
        verifiedEmail = verifiedEmail != null && !verifiedEmail.isBlank() ? verifiedEmail.trim().toLowerCase() : null;

        // Email verification policy (2026-10-18): a GitHub sign-in grants access only to a verified
        // Orvix account. GitHub's evidence counts only when GitHub reports the address as a VERIFIED
        // primary email and it is the account's own address.
        if (user != null && !user.isEmailVerified()) {
            if (verifiedEmail != null && verifiedEmail.equals(user.getEmail())) {
                user.setEmailVerified(true);
                userRepository.save(user);
            } else {
                throw new com.orvix.api.identity.exception.EmailNotVerifiedException();
            }
        }
        if (user == null) {
            Optional<User> byEmail = verifiedEmail != null ? userRepository.findByEmail(verifiedEmail) : Optional.empty();
            if (byEmail.isPresent()) {
                User existingUser = byEmail.get();
                if (!existingUser.isEmailVerified()) {
                    throw new IllegalStateException("An Orvix account already uses this email but it has not been verified. "
                            + "Log in with your password, verify your email, then connect GitHub from your profile.");
                }
                if (connectionRepository.findByUserId(existingUser.getId()).isPresent()) {
                    throw new IllegalStateException("That Orvix account is already connected to a different GitHub account.");
                }
                user = existingUser;
            } else if (verifiedEmail != null) {
                user = createUserFromGitHub(verifiedEmail, true, profile);
            } else {
                // No verified address: the account could never be verified, so none is created.
                throw new IllegalStateException("Your GitHub account has no verified primary email. Verify one on GitHub "
                        + "(Settings → Emails) or sign up with your email address instead.");
            }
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
                "read:user,user:email,repo,workflow"
            );
        }
        connectionRepository.save(connection);

        // 6. Issue JWT & Refresh Token
        if (user.isSuspended()) {
            auditService.logEvent(user.getId(), "Login Refused (suspended)", null, null);
            throw new com.orvix.api.identity.exception.AccountSuspendedException();
        }
        String token = jwtService.generateToken(user);
        String rawRefreshToken = jwtService.generateRefreshToken();
        createRefreshToken(user, rawRefreshToken);

        auditService.logEvent(user.getId(), "GITHUB_LOGIN", "Logged in via GitHub account @" + profile.login());

        return new LoginResponse(
                token, 
                rawRefreshToken,
                user.isEmailVerified(), 
                user.getFirstName(), 
                user.getLastName()
        );
    }

    private User createUserFromGitHub(String email, boolean emailVerified, GitHubApiClient.GitHubUserProfile profile) {
        {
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
            // Verified only when GitHub reported this address as a verified primary email.
            newUser.setEmailVerified(emailVerified);
            newUser.setRole(Role.ENGINEER);
            newUser.setCreatedAt(LocalDateTime.now());

            return userRepository.save(newUser);
        }
    }

    @Transactional
    /**
     * Completes "connect GitHub" for a signed-in user. The state must have been issued to this same
     * user: the callback is posted by the frontend with the user's own credentials, so a connect link
     * created by someone else (sent to a victim) cannot attach the victim's GitHub token to the
     * attacker's account.
     */
    public GitHubConnection handleOAuthCallback(UUID currentUserId, String code, String state) {
        OAuthState pending = state != null ? pendingStates.remove(state) : null;
        if (pending == null || (System.currentTimeMillis() - pending.createdAt()) > 600_000) {
            throw new IllegalArgumentException("Invalid or expired OAuth state parameter. Possible CSRF attempt.");
        }
        if (!pending.userId().equals(currentUserId)) {
            throw new SecurityException("This GitHub connection was started by a different account.");
        }

        UUID userId = pending.userId();
        String rawToken = gitHubApiClient.exchangeCodeForToken(code);
        GitHubApiClient.GitHubUserProfile profile = gitHubApiClient.fetchUserProfile(rawToken);

        // One GitHub account belongs to at most one Orvix account.
        connectionRepository.findByGithubUserId(profile.id())
                .filter(other -> !other.getUserId().equals(userId))
                .ifPresent(other -> {
                    throw new IllegalStateException("This GitHub account is already connected to another Orvix account.");
                });

        String encryptedToken = tokenEncryptionService.encrypt(rawToken);
        Optional<GitHubConnection> existing = connectionRepository.findByUserId(userId);
        GitHubConnection connection;

        if (existing.isPresent()) {
            connection = existing.get();
            // Reconnecting may switch to a different GitHub account: keep identity and token consistent.
            connection.setGithubUserId(profile.id());
            connection.setGithubUsername(profile.login());
            connection.setAvatarUrl(profile.avatarUrl());
            connection.setProfileUrl(profile.htmlUrl());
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
                "read:user,user:email,repo,workflow"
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

    private RefreshToken createRefreshToken(User user, String rawToken) {
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setId(UUID.randomUUID());
        refreshToken.setUserId(user.getId());
        refreshToken.setToken(com.orvix.api.identity.security.TokenHasher.hash(rawToken));  // digest only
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

package com.orvix.api.identity.service;

import com.orvix.api.audit.service.AuditService;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.dto.*;
import com.orvix.api.identity.entity.RefreshToken;
import com.orvix.api.identity.security.TokenHasher;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.exception.IdentityException;
import com.orvix.api.identity.repository.RefreshTokenRepository;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.onboarding.repository.EngineerProfileRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class IdentityService {

    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditService auditService;
    private final EmailVerificationService emailVerificationService;
    private final EngineerProfileRepository profileRepository;

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9+_.-]+@(.+)$");
    // Require at least one uppercase, one lowercase, one number, minimum 8 characters
    static final String PASSWORD_POLICY_MESSAGE =
            "Password must be 8 to 72 characters long and contain at least one uppercase letter, one lowercase letter, and one number.";
    static final Pattern PASSWORD_PATTERN = Pattern.compile("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)[a-zA-Z\\d\\w\\W]{8,}$");

    /** BCrypt only uses the first 72 bytes; longer passwords are refused rather than silently truncated. */
    static final int MAX_PASSWORD_BYTES = 72;



    static boolean isAcceptablePassword(String password) {
        return password != null
                && PASSWORD_PATTERN.matcher(password).matches()
                && password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= MAX_PASSWORD_BYTES;
    }

    public IdentityService(UserRepository userRepository, 
                           RefreshTokenRepository refreshTokenRepository,
                           PasswordEncoder passwordEncoder, 
                           JwtService jwtService,
                           AuditService auditService,
                           EmailVerificationService emailVerificationService,
                           EngineerProfileRepository profileRepository) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.auditService = auditService;
        this.emailVerificationService = emailVerificationService;
        this.profileRepository = profileRepository;
        this.dummyHash = passwordEncoder.encode(UUID.randomUUID().toString());
    }

    /** A real BCrypt hash of a random string, used to equalise login timing for unknown emails. */
    private final String dummyHash;

    @Transactional
    public SignupResponse signup(SignupRequest request) {
        if (request.email() == null || !EMAIL_PATTERN.matcher(request.email()).matches()) {
            throw new IdentityException("Invalid email address.");
        }
        if (!isAcceptablePassword(request.password())) {
            throw new IdentityException(PASSWORD_POLICY_MESSAGE);
        }
        if (request.firstName() == null || request.firstName().trim().isEmpty()) {
            throw new IdentityException("First name is required.");
        }
        if (request.lastName() == null || request.lastName().trim().isEmpty()) {
            throw new IdentityException("Last name is required.");
        }
        String email = request.email().trim().toLowerCase();
        java.util.Optional<User> existing = userRepository.findByEmail(email);
        if (existing.isPresent()) {
            // Same response as a new signup, so the form cannot be used to discover accounts. The
            // owner of the address learns about it by email instead.
            emailVerificationService.notifyExistingAccount(existing.get());
            return new SignupResponse(null, null, false, request.firstName().trim(), request.lastName().trim());
        }

        User user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setEmailVerified(false);
        user.setRole(Role.ENGINEER);
        user.setCreatedAt(LocalDateTime.now());

        user = userRepository.save(user);

        emailVerificationService.createAndSendVerificationToken(user.getId(), user.getEmail());
        auditService.logEvent(user.getId(), "Account Created", null, null);

        // No session until the email is verified (product decision 2026-10-18): signup returns no tokens.
        return new SignupResponse(null, null, false, user.getFirstName(), user.getLastName());
    }

    @Transactional(readOnly = true)
    public MeResponse me(UUID userId) {
        User user = userRepository.findById(userId).orElseThrow(() -> new IdentityException("User not found."));
        return new MeResponse(user.getId(), user.getEmail(), user.getFirstName(), user.getLastName(),
                user.getRole().name(), user.isEmailVerified(), profileRepository.existsByUserId(user.getId()));
    }

    @Transactional
    public LoginResponse login(LoginRequest request) {
        if (request == null || request.email() == null || request.password() == null) {
            throw new IdentityException("Invalid email or password.");
        }
        java.util.Optional<User> found = userRepository.findByEmail(request.email().trim().toLowerCase());
        if (found.isEmpty()) {
            // Spend the same BCrypt time as a real check so response timing does not reveal accounts.
            passwordEncoder.matches(request.password(), dummyHash);
            throw new IdentityException("Invalid email or password.");
        }
        User user = found.get();

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            auditService.logEvent(user.getId(), "Login Failure", null, null);
            throw new IdentityException("Invalid email or password.");
        }
        // Checked only after the password, so this does not reveal anything to someone without it.
        if (user.isSuspended()) {
            auditService.logEvent(user.getId(), "Login Refused (suspended)", null, null);
            throw new com.orvix.api.identity.exception.AccountSuspendedException();
        }
        if (!user.isEmailVerified()) {
            auditService.logEvent(user.getId(), "Login Refused (unverified)", null, null);
            throw new com.orvix.api.identity.exception.EmailNotVerifiedException();
        }

        String token = jwtService.generateToken(user);
        IssuedRefreshToken refreshToken = createRefreshToken(user);
        
        auditService.logEvent(user.getId(), "Login Success", null, null);
        
        return new LoginResponse(
                token,
                refreshToken.raw(),
                user.isEmailVerified(),
                user.getFirstName(),
                user.getLastName()
        );
    }


    /** Concurrent tabs may present the same refresh token within this window; that is not theft. */
    static final java.time.Duration ROTATION_GRACE = java.time.Duration.ofSeconds(30);

    /**
     * Rotates a refresh token. Tokens are looked up by SHA-256 digest. A token that was already
     * rotated is a replay: within a short grace window (two tabs refreshing at once) it is simply
     * refused; after it, the whole session family is revoked and all access tokens invalidated,
     * because someone else is holding a copy.
     */
    @Transactional(noRollbackFor = IdentityException.class)
    public RefreshTokenResponse refreshToken(RefreshTokenRequest request) {
        String presented = request != null ? request.refreshToken() : null;
        RefreshToken refreshToken = refreshTokenRepository.findByToken(TokenHasher.hash(presented == null ? "" : presented))
                .orElseThrow(() -> new IdentityException("Invalid refresh token."));

        if (refreshToken.isRevoked()) {
            boolean recentRotation = refreshToken.getRotatedAt() != null
                    && refreshToken.getRotatedAt().isAfter(LocalDateTime.now().minus(ROTATION_GRACE));
            if (recentRotation) {
                // Two requests refreshed with the same token at once; the other one already has the
                // new session. Distinct status so the web proxy can retry instead of logging out.
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.CONFLICT, "Session refresh already in progress.");
            }
            // A rotated token presented again later: someone else holds a copy. Revoke the family.
            refreshTokenRepository.revokeAllForUser(refreshToken.getUserId());
            userRepository.findById(refreshToken.getUserId()).ifPresent(u -> {
                u.bumpTokenVersion();
                userRepository.save(u);
            });
            auditService.logEvent(refreshToken.getUserId(), "Refresh Token Reuse Detected", null, null);
            throw new IdentityException("Refresh token is expired or revoked.");
        }
        if (refreshToken.getExpiresAt().isBefore(LocalDateTime.now())) {
            refreshTokenRepository.delete(refreshToken);
            throw new IdentityException("Refresh token is expired or revoked.");
        }

        User user = userRepository.findById(refreshToken.getUserId())
                .orElseThrow(() -> new IdentityException("User not found."));
        if (user.isSuspended()) {
            throw new com.orvix.api.identity.exception.AccountSuspendedException();
        }
        if (!user.isEmailVerified()) {
            throw new com.orvix.api.identity.exception.EmailNotVerifiedException();
        }

        String token = jwtService.generateToken(user);

        // Rotate: the old token is kept (revoked, with rotated_at) so a replay can be detected.
        refreshToken.setRevoked(true);
        refreshToken.setRotatedAt(LocalDateTime.now());
        refreshTokenRepository.save(refreshToken);
        IssuedRefreshToken newRefreshToken = createRefreshToken(user);

        return new RefreshTokenResponse(token, newRefreshToken.raw());
    }

    /**
     * Ends the session that owns this refresh token. Works without an access token (an expired
     * session can still log out); revoking requires possessing the refresh token itself.
     */
    @Transactional
    public void logout(String refreshTokenStr) {
        if (refreshTokenStr == null || refreshTokenStr.isBlank()) return;
        refreshTokenRepository.findByToken(TokenHasher.hash(refreshTokenStr)).ifPresent(token -> {
            token.setRevoked(true);
            refreshTokenRepository.save(token);
            auditService.logEvent(token.getUserId(), "Logout", null, null);
        });
    }

    /**
     * Sends a fresh verification link if the address belongs to an unverified account. Always
     * returns normally, so the endpoint cannot be used to discover accounts. Each new link replaces
     * the previous one; EmailVerificationService throttles how often a link can be re-sent.
     */
    @Transactional
    public void resendVerificationEmail(String email) {
        if (email == null || email.isBlank()) return;
        userRepository.findByEmail(email.trim().toLowerCase())
                .filter(u -> !u.isEmailVerified())
                .ifPresent(u -> emailVerificationService.resendIfAllowed(u.getId(), u.getEmail()));
    }

    /** A raw refresh token (returned to the client once) and its stored, hashed record. */
    record IssuedRefreshToken(String raw, RefreshToken stored) {}

    private IssuedRefreshToken createRefreshToken(User user) {
        String raw = jwtService.generateRefreshToken();
        RefreshToken refreshToken = new RefreshToken();
        refreshToken.setId(UUID.randomUUID());
        refreshToken.setUserId(user.getId());
        refreshToken.setToken(TokenHasher.hash(raw));
        refreshToken.setExpiresAt(LocalDateTime.now().plusSeconds(jwtService.getRefreshExpiration() / 1000));
        refreshToken.setRevoked(false);
        refreshToken.setCreatedAt(LocalDateTime.now());
        
        return new IssuedRefreshToken(raw, refreshTokenRepository.save(refreshToken));
    }
}

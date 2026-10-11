package com.orvix.api.identity.service;

import com.orvix.api.audit.service.AuditService;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.dto.*;
import com.orvix.api.identity.entity.RefreshToken;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.exception.IdentityException;
import com.orvix.api.identity.repository.RefreshTokenRepository;
import com.orvix.api.identity.repository.UserRepository;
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

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9+_.-]+@(.+)$");
    // Require at least one uppercase, one lowercase, one number, minimum 8 characters
    static final String PASSWORD_POLICY_MESSAGE =
            "Password must be at least 8 characters long and contain at least one uppercase letter, one lowercase letter, and one number.";
    static final Pattern PASSWORD_PATTERN = Pattern.compile("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d)[a-zA-Z\\d\\w\\W]{8,}$");

    public IdentityService(UserRepository userRepository, 
                           RefreshTokenRepository refreshTokenRepository,
                           PasswordEncoder passwordEncoder, 
                           JwtService jwtService,
                           AuditService auditService,
                           EmailVerificationService emailVerificationService) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.auditService = auditService;
        this.emailVerificationService = emailVerificationService;
    }

    @Transactional
    public SignupResponse signup(SignupRequest request) {
        if (request.email() == null || !EMAIL_PATTERN.matcher(request.email()).matches()) {
            throw new IdentityException("Invalid email address.");
        }
        if (request.password() == null || !PASSWORD_PATTERN.matcher(request.password()).matches()) {
            throw new IdentityException(PASSWORD_POLICY_MESSAGE);
        }
        if (request.firstName() == null || request.firstName().trim().isEmpty()) {
            throw new IdentityException("First name is required.");
        }
        if (request.lastName() == null || request.lastName().trim().isEmpty()) {
            throw new IdentityException("Last name is required.");
        }
        if (userRepository.existsByEmail(request.email())) {
            throw new IdentityException("Email is already in use.");
        }

        User user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail(request.email().trim().toLowerCase());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFirstName(request.firstName().trim());
        user.setLastName(request.lastName().trim());
        user.setEmailVerified(false);
        user.setRole(Role.ENGINEER);
        user.setCreatedAt(LocalDateTime.now());

        user = userRepository.save(user);

        // Generate email verification token
        emailVerificationService.createAndSendVerificationToken(user.getId(), user.getEmail());

        String token = jwtService.generateToken(user);
        RefreshToken refreshToken = createRefreshToken(user);
        
        auditService.logEvent(user.getId(), "Account Created", null, null);

        return new SignupResponse(
                token, 
                refreshToken.getToken(), 
                user.isEmailVerified(), 
                user.getFirstName(), 
                user.getLastName()
        );
    }

    @Transactional
    public LoginResponse login(LoginRequest request) {
        User user = userRepository.findByEmail(request.email().trim().toLowerCase())
                .orElseThrow(() -> new IdentityException("Invalid email or password."));
                
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            auditService.logEvent(user.getId(), "Login Failure", null, null);
            throw new IdentityException("Invalid email or password.");
        }
        
        String token = jwtService.generateToken(user);
        RefreshToken refreshToken = createRefreshToken(user);
        
        auditService.logEvent(user.getId(), "Login Success", null, null);
        
        return new LoginResponse(
                token, 
                refreshToken.getToken(), 
                user.isEmailVerified(), 
                user.getFirstName(), 
                user.getLastName()
        );
    }
    
    @Transactional
    public RefreshTokenResponse refreshToken(RefreshTokenRequest request) {
        RefreshToken refreshToken = refreshTokenRepository.findByToken(request.refreshToken())
                .orElseThrow(() -> new IdentityException("Invalid refresh token."));
                
        if (refreshToken.isRevoked() || refreshToken.getExpiresAt().isBefore(LocalDateTime.now())) {
            refreshTokenRepository.delete(refreshToken);
            throw new IdentityException("Refresh token is expired or revoked.");
        }
        
        User user = userRepository.findById(refreshToken.getUserId())
                .orElseThrow(() -> new IdentityException("User not found."));
                
        String token = jwtService.generateToken(user);
        
        // Rotate refresh token
        refreshTokenRepository.delete(refreshToken);
        RefreshToken newRefreshToken = createRefreshToken(user);
        
        return new RefreshTokenResponse(token, newRefreshToken.getToken());
    }
    
    @Transactional
    public void logout(String refreshTokenStr, UUID userId) {
        refreshTokenRepository.findByToken(refreshTokenStr).ifPresent(token -> {
            token.setRevoked(true);
            refreshTokenRepository.save(token);
        });
        
        auditService.logEvent(userId, "Logout", null, null);
    }

    @Transactional
    public void resendVerificationEmail(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IdentityException("User not found."));
        if (user.isEmailVerified()) {
            throw new IdentityException("Email is already verified.");
        }
        emailVerificationService.createAndSendVerificationToken(user.getId(), user.getEmail());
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
}

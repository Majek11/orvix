package com.orvix.api.identity.controller;

import com.orvix.api.identity.dto.*;
import com.orvix.api.identity.service.EmailVerificationService;
import com.orvix.api.identity.service.IdentityService;
import com.orvix.api.identity.service.PasswordResetService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/auth")
public class IdentityController {

    private final IdentityService identityService;
    private final EmailVerificationService emailVerificationService;
    private final PasswordResetService passwordResetService;

    public IdentityController(IdentityService identityService,
                              EmailVerificationService emailVerificationService,
                              PasswordResetService passwordResetService) {
        this.identityService = identityService;
        this.emailVerificationService = emailVerificationService;
        this.passwordResetService = passwordResetService;
    }

    /** The signed-in user. /auth/** is public, so an anonymous call answers 401 here. */
    @GetMapping("/me")
    public ResponseEntity<MeResponse> me(@AuthenticationPrincipal String userId) {
        // Without a valid token the principal is Spring Security's anonymous user.
        if (userId == null || "anonymousUser".equals(userId)) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        return ResponseEntity.ok(identityService.me(UUID.fromString(userId)));
    }

    @PostMapping("/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public SignupResponse signup(@RequestBody SignupRequest request) {
        return identityService.signup(request);
    }

    @PostMapping("/login")
    @ResponseStatus(HttpStatus.OK)
    public LoginResponse login(@RequestBody LoginRequest request) {
        return identityService.login(request);
    }

    @PostMapping("/refresh")
    @ResponseStatus(HttpStatus.OK)
    public RefreshTokenResponse refresh(@RequestBody RefreshTokenRequest request) {
        return identityService.refreshToken(request);
    }

    /** Ends the session owning this refresh token. No access token needed (expired sessions can log out). */
    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestBody(required = false) RefreshTokenRequest request) {
        identityService.logout(request != null ? request.refreshToken() : null);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/verify-email/{token}")
    public ResponseEntity<Map<String, String>> verifyEmail(@PathVariable String token) {
        emailVerificationService.verifyEmail(token);
        return ResponseEntity.ok(Map.of("message", "Email verified successfully."));
    }

    /**
     * Public: unverified users have no session. Always answers the same way, whether or not the
     * address has an (unverified) account. Rate-limited per IP and throttled per account.
     */
    @PostMapping("/resend-verification")
    public ResponseEntity<Map<String, String>> resendVerification(@RequestBody(required = false) Map<String, String> body) {
        identityService.resendVerificationEmail(body != null ? body.get("email") : null);
        return ResponseEntity.ok(Map.of("message",
                "If that address has an account waiting for verification, a new link is on its way."));
    }

    @PostMapping("/password-reset/request")
    public ResponseEntity<Map<String, String>> requestPasswordReset(@RequestBody Map<String, String> body) {
        String email = body.get("email");
        if (email != null) {
            passwordResetService.requestPasswordReset(email);
        }
        return ResponseEntity.ok(Map.of("message", "If an account exists for that email, a password reset link has been sent."));
    }

    @PostMapping("/password-reset/confirm")
    public ResponseEntity<Map<String, String>> confirmPasswordReset(@RequestBody Map<String, String> body) {
        String token = body.get("token");
        String newPassword = body.get("newPassword");
        passwordResetService.confirmPasswordReset(token, newPassword);
        return ResponseEntity.ok(Map.of("message", "Password has been reset successfully."));
    }
}
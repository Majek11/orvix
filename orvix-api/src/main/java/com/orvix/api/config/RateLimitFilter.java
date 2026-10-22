package com.orvix.api.config;

import io.github.bucket4j.Bandwidth;
import io.github.bucket4j.Bucket;
import io.github.bucket4j.Refill;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * In-memory bucket-based rate limiter.
 * Keyed by (endpoint-category, IP) to allow per-route limits.
 * Replaceable with Redis by swapping the ConcurrentHashMap for a Redis-backed store
 * without changing any business logic.
 */
@Component
public class RateLimitFilter extends OncePerRequestFilter {

    private enum RateLimitTier {
        AUTH_SENSITIVE,   // login, signup, reset, verify, GitHub OAuth — orvix.rate-limit.auth-per-minute (10)
        REFRESH_TOKEN,    // token refresh — 30 req/min (higher; has own security)
        SUBMISSION,       // submission endpoints — 20 req/min
        GENERAL           // everything else — unlimited
    }

    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    /**
     * Shared secret the web app's server-side proxy (BFF) sends with the browser's IP. All browser
     * traffic reaches the API through that proxy, so without it every user would share the proxy's
     * rate-limit bucket. The client IP header is honoured only when the secret matches.
     */
    @org.springframework.beans.factory.annotation.Value("${orvix.bff.shared-secret:}")
    private String bffSharedSecret = "";

    /** Records whether the web app's proxy presents the right secret (admin integration status). */
    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private com.orvix.api.ops.IntegrationSignals signals;

    @org.springframework.beans.factory.annotation.Value("${orvix.rate-limit.auth-per-minute:10}")
    private int authPerMinute = 10;

    private Bucket createBucket(RateLimitTier tier) {
        return switch (tier) {
            case AUTH_SENSITIVE -> Bucket.builder()
                    .addLimit(Bandwidth.classic(authPerMinute, Refill.greedy(authPerMinute, Duration.ofMinutes(1))))
                    .build();
            case REFRESH_TOKEN -> Bucket.builder()
                    .addLimit(Bandwidth.classic(30, Refill.greedy(30, Duration.ofMinutes(1))))
                    .build();
            case SUBMISSION -> Bucket.builder()
                    .addLimit(Bandwidth.classic(20, Refill.greedy(20, Duration.ofMinutes(1))))
                    .build();
            default -> throw new IllegalStateException("GENERAL tier should not create a bucket");
        };
    }

    private RateLimitTier resolveTier(String path) {
        // Everything that sends email, checks a credential or starts/completes an OAuth flow.
        if (path.startsWith("/api/v1/auth/login")
                || path.startsWith("/api/v1/auth/signup")
                || path.startsWith("/api/v1/auth/password-reset")
                || path.startsWith("/api/v1/auth/verify-email")
                || path.startsWith("/api/v1/auth/resend-verification")
                || path.startsWith("/api/v1/github/login-url")
                || path.startsWith("/api/v1/github/login/callback")
                || path.startsWith("/api/v1/github/connect")) {
            return RateLimitTier.AUTH_SENSITIVE;
        }
        if (path.startsWith("/api/v1/auth/refresh")) {
            return RateLimitTier.REFRESH_TOKEN;
        }
        // Submission endpoints: POST to /api/v1/experiences/{id}/submissions
        if (path.matches("/api/v1/experiences/[^/]+/submissions.*")) {
            return RateLimitTier.SUBMISSION;
        }
        return RateLimitTier.GENERAL;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        String presentedKey = request.getHeader("X-Orvix-BFF-Key");
        if (signals != null && presentedKey != null) {
            if (bffKeyMatches(presentedKey)) signals.accepted(com.orvix.api.ops.IntegrationSignals.Source.WEB_PROXY);
            else signals.rejected(com.orvix.api.ops.IntegrationSignals.Source.WEB_PROXY);
        }

        RateLimitTier tier = resolveTier(request.getRequestURI());

        if (tier == RateLimitTier.GENERAL) {
            filterChain.doFilter(request, response);
            return;
        }

        String bucketKey = tier.name() + ":" + clientIp(request);
        Bucket bucket = buckets.computeIfAbsent(bucketKey, k -> createBucket(tier));

        if (bucket.tryConsume(1)) {
            filterChain.doFilter(request, response);
        } else {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setContentType("application/json");
            response.getWriter().write(
                // The path is not echoed: it is attacker-controlled and was written into JSON unescaped.
                "{\"status\":429,\"error\":\"Too Many Requests\",\"message\":\"Rate limit exceeded. Please slow down and try again.\"}"
            );
        }
    }

    /** The browser's IP when the request comes from the trusted BFF, otherwise the TCP peer. */
    String clientIp(HttpServletRequest request) {
        String presented = request.getHeader("X-Orvix-BFF-Key");
        String clientIp = request.getHeader("X-Orvix-Client-IP");
        if (presented != null && clientIp != null && bffKeyMatches(presented)
                && clientIp.matches("[0-9a-fA-F:.]{2,45}")) {
            return clientIp;
        }
        return request.getRemoteAddr();
    }

    /** Constant-time comparison with the configured secret; never matches when none is configured. */
    private boolean bffKeyMatches(String presented) {
        return bffSharedSecret != null && !bffSharedSecret.isBlank()
                && java.security.MessageDigest.isEqual(
                        presented.getBytes(java.nio.charset.StandardCharsets.UTF_8),
                        bffSharedSecret.getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }
}

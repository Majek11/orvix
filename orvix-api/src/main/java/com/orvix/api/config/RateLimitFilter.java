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
        AUTH_SENSITIVE,   // login / signup — 10 req/min
        REFRESH_TOKEN,    // token refresh — 30 req/min (higher; has own security)
        SUBMISSION,       // submission endpoints — 20 req/min
        GENERAL           // everything else — unlimited
    }

    private final Map<String, Bucket> buckets = new ConcurrentHashMap<>();

    private Bucket createBucket(RateLimitTier tier) {
        return switch (tier) {
            case AUTH_SENSITIVE -> Bucket.builder()
                    .addLimit(Bandwidth.classic(10, Refill.greedy(10, Duration.ofMinutes(1))))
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
        if (path.startsWith("/api/v1/auth/login")
                || path.startsWith("/api/v1/auth/signup")) {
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

        RateLimitTier tier = resolveTier(request.getRequestURI());

        if (tier == RateLimitTier.GENERAL) {
            filterChain.doFilter(request, response);
            return;
        }

        String bucketKey = tier.name() + ":" + request.getRemoteAddr();
        Bucket bucket = buckets.computeIfAbsent(bucketKey, k -> createBucket(tier));

        if (bucket.tryConsume(1)) {
            filterChain.doFilter(request, response);
        } else {
            response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
            response.setContentType("application/json");
            response.getWriter().write(
                "{\"status\":429,\"error\":\"Too Many Requests\",\"message\":\"Rate limit exceeded. Please slow down and try again.\",\"path\":\"" + request.getRequestURI() + "\"}"
            );
        }
    }
}

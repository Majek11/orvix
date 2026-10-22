package com.orvix.api.mentor.service;

import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class MentorRateLimiterService {

    private static final int MAX_MESSAGES_PER_SESSION = 50;
    private static final int MAX_REQUESTS_PER_MINUTE = 15;

    private final Map<UUID, UserRequestTracker> userTrackers = new ConcurrentHashMap<>();

    public void validateSessionMessageCount(long currentMessageCount) {
        if (currentMessageCount >= MAX_MESSAGES_PER_SESSION) {
            throw new IllegalArgumentException("Mentor session message limit reached (max " + MAX_MESSAGES_PER_SESSION + " messages). Please start a new session for further discussions.");
        }
    }

    public void checkRateLimit(UUID userId) {
        UserRequestTracker tracker = userTrackers.computeIfAbsent(userId, k -> new UserRequestTracker());
        if (!tracker.allowRequest()) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "You're sending messages faster than the mentor can think. Wait a moment and try again.");
        }
    }

    private static class UserRequestTracker {
        private int requestCount = 0;
        private LocalDateTime windowStart = LocalDateTime.now();

        public synchronized boolean allowRequest() {
            LocalDateTime now = LocalDateTime.now();
            if (windowStart.plusMinutes(1).isBefore(now)) {
                windowStart = now;
                requestCount = 0;
            }
            if (requestCount >= MAX_REQUESTS_PER_MINUTE) {
                return false;
            }
            requestCount++;
            return true;
        }
    }
}

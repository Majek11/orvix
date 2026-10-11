package com.orvix.api.mentor.service;

import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class MentorRateLimiterService {

    private static final int MAX_MESSAGES_PER_SESSION = 50;
    private static final int MAX_REQUESTS_PER_MINUTE = 15;
    private static final int MAX_CONTEXT_CHARACTERS = 8000;

    private final Map<UUID, UserRequestTracker> userTrackers = new ConcurrentHashMap<>();

    public void validateSessionMessageCount(long currentMessageCount) {
        if (currentMessageCount >= MAX_MESSAGES_PER_SESSION) {
            throw new IllegalArgumentException("Mentor session message limit reached (max " + MAX_MESSAGES_PER_SESSION + " messages). Please start a new session for further discussions.");
        }
    }

    public void checkRateLimit(UUID userId) {
        UserRequestTracker tracker = userTrackers.computeIfAbsent(userId, k -> new UserRequestTracker());
        if (!tracker.allowRequest()) {
            throw new IllegalStateException("Rate limit exceeded. Please wait a moment before sending another message to the mentor.");
        }
    }

    public String trimContext(String contextText) {
        if (contextText == null || contextText.length() <= MAX_CONTEXT_CHARACTERS) {
            return contextText;
        }
        return contextText.substring(0, MAX_CONTEXT_CHARACTERS) + "\n... [Context trimmed for length]";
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

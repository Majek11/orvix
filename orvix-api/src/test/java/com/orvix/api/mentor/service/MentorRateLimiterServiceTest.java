package com.orvix.api.mentor.service;

import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class MentorRateLimiterServiceTest {

    private final MentorRateLimiterService service = new MentorRateLimiterService();

    @Test
    void throwsWhenSessionMessageLimitExceeded() {
        assertThrows(IllegalArgumentException.class, () -> service.validateSessionMessageCount(50));
        assertDoesNotThrow(() -> service.validateSessionMessageCount(49));
    }
}

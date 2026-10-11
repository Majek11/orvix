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

    @Test
    void trimsContextWhenTooLong() {
        String longText = "A".repeat(10000);
        String trimmed = service.trimContext(longText);

        assertTrue(trimmed.length() < 10000);
        assertTrue(trimmed.contains("[Context trimmed for length]"));
    }
}

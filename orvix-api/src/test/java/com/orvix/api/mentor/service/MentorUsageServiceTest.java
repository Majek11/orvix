package com.orvix.api.mentor.service;

import com.orvix.api.mentor.provider.CompletionResponse.Usage;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MentorUsageServiceTest {

    @Test
    void costsAReplyAtSonnet55Prices() {
        // 1,000 input x $2 + 500 output x $10 + 10,000 cache reads x $0.20 + 2,000 cache writes x $2.50 (per million)
        // = 2,000 + 5,000 + 2,000 + 5,000 micro-dollars = $0.014
        assertEquals(14_000, MentorUsageService.costMicros(new Usage("claude-sonnet-5-5", 1_000, 500, 10_000, 2_000)));
    }

    @Test
    void scriptedRepliesCostNothingAndUnknownModelsAreCostedAsSonnet() {
        assertEquals(0, MentorUsageService.costMicros(Usage.none("mock")));
        assertEquals(10_000, MentorUsageService.costMicros(new Usage("some-future-model", 0, 1_000, 0, 0)));
    }
}

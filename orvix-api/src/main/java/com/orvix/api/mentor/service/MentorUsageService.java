package com.orvix.api.mentor.service;

import com.orvix.api.mentor.entity.MentorUsage;
import com.orvix.api.mentor.prompt.MentorPrompts;
import com.orvix.api.mentor.provider.CompletionResponse;
import com.orvix.api.mentor.repository.MentorUsageRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import com.orvix.api.billing.service.EntitlementService;
import com.orvix.api.billing.service.PlanRequiredException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/**
 * Records every mentor reply with its token usage and cost, and enforces the monthly reply quota
 * (calendar month, UTC), which depends on the user's plan (EntitlementService). A limit of 0 means unlimited.
 */
@Service
public class MentorUsageService {

    private static final Logger log = LoggerFactory.getLogger(MentorUsageService.class);

    /**
     * Anthropic list prices in USD per million tokens (input, output, cache read, 5-minute cache write),
     * as of 2026-10. A price per million tokens is also the price in micro-dollars per token.
     */
    private static final Map<String, double[]> PRICES = Map.of(
            "claude-sonnet-5-5", new double[]{2.00, 10.00, 0.20, 2.50},
            "claude-sonnet-5", new double[]{2.00, 10.00, 0.20, 2.50},
            "claude-opus-5-5", new double[]{4.00, 20.00, 0.20, 5.00},
            "claude-haiku-5-5", new double[]{0.10, 0.50, 0.01, 0.125});

    public record Quota(long used, int limit, OffsetDateTime resetsAt) {
        public boolean unlimited() {
            return limit <= 0;
        }
    }

    private final MentorUsageRepository repository;
    private final EntitlementService entitlements;

    public MentorUsageService(MentorUsageRepository repository, EntitlementService entitlements) {
        this.repository = repository;
        this.entitlements = entitlements;
    }

    public Quota quota(UUID userId) {
        OffsetDateTime monthStart = OffsetDateTime.now(ZoneOffset.UTC)
                .withDayOfMonth(1).withHour(0).withMinute(0).withSecond(0).withNano(0);
        long used = repository.countByUserIdAndCreatedAtGreaterThanEqual(userId, monthStart);
        return new Quota(used, entitlements.mentorRepliesPerMonth(userId), monthStart.plusMonths(1));
    }

    /** @throws ResponseStatusException 429 when this month's replies are used up */
    public void checkQuota(UUID userId) {
        Quota quota = quota(userId);
        if (!quota.unlimited() && quota.used() >= quota.limit()) {
            String message = "You've used all " + quota.limit() + " mentor replies for this month. They reset on "
                    + quota.resetsAt().format(DateTimeFormatter.ofPattern("d MMMM", Locale.ENGLISH)) + ".";
            if (entitlements.tier(userId) == EntitlementService.Tier.FREE) {
                throw new PlanRequiredException(message + " Pro includes " + entitlements.proMentorReplies() + " a month.");
            }
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS, message);
        }
    }

    public MentorUsage record(UUID userId, UUID mentorSessionId, MentorUsage.Kind kind, String provider,
                              CompletionResponse.Usage usage) {
        CompletionResponse.Usage u = usage != null ? usage : CompletionResponse.Usage.none(provider);
        MentorUsage row = new MentorUsage(userId, mentorSessionId, kind, provider, u.model(), MentorPrompts.VERSION,
                u.inputTokens(), u.outputTokens(), u.cacheReadTokens(), u.cacheWriteTokens(), costMicros(u));
        return repository.save(row);
    }

    static long costMicros(CompletionResponse.Usage u) {
        if (u.inputTokens() + u.outputTokens() + u.cacheReadTokens() + u.cacheWriteTokens() == 0) return 0;
        double[] p = PRICES.get(u.model());
        if (p == null) {
            log.warn("[Mentor] No price for model {}; costing it as claude-sonnet-5-5", u.model());
            p = PRICES.get("claude-sonnet-5-5");
        }
        return Math.round(u.inputTokens() * p[0] + u.outputTokens() * p[1]
                + u.cacheReadTokens() * p[2] + u.cacheWriteTokens() * p[3]);
    }
}

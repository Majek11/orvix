package com.orvix.api.ops;

import org.springframework.stereotype.Component;

import java.time.Instant;
import java.util.EnumMap;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Evidence from live traffic that an integration is wired up correctly: signed webhooks that were
 * accepted or rejected, and whether the web app's proxy presents the right shared secret.
 *
 * <p>A wrong secret on one side of an integration does not fail at startup; it shows up as rejected
 * requests. Recording them lets the admin integration status say "LiveKit webhooks are being rejected"
 * instead of leaving it to the logs. Kept in memory: it covers the time since this server started.
 */
@Component
public class IntegrationSignals {

    public enum Source { LIVEKIT_WEBHOOK, GITHUB_WEBHOOK, CALENDLY_WEBHOOK, PAYSTACK_WEBHOOK, WEB_PROXY }

    public record Snapshot(Instant lastAccepted, long accepted, Instant lastRejected, long rejected) {
        /** Rejections that happened after the last success: the integration is currently misconfigured. */
        public boolean failingNow() {
            return lastRejected != null && (lastAccepted == null || lastRejected.isAfter(lastAccepted));
        }
    }

    private static final class Counter {
        final AtomicReference<Instant> lastAccepted = new AtomicReference<>();
        final AtomicReference<Instant> lastRejected = new AtomicReference<>();
        final AtomicLong accepted = new AtomicLong();
        final AtomicLong rejected = new AtomicLong();
    }

    private final Map<Source, Counter> counters = new EnumMap<>(Source.class);

    public IntegrationSignals() {
        for (Source s : Source.values()) counters.put(s, new Counter());
    }

    public void accepted(Source source) {
        Counter c = counters.get(source);
        c.accepted.incrementAndGet();
        c.lastAccepted.set(Instant.now());
    }

    public void rejected(Source source) {
        Counter c = counters.get(source);
        c.rejected.incrementAndGet();
        c.lastRejected.set(Instant.now());
    }

    public Snapshot snapshot(Source source) {
        Counter c = counters.get(source);
        return new Snapshot(c.lastAccepted.get(), c.accepted.get(), c.lastRejected.get(), c.rejected.get());
    }
}

package com.orvix.api.mentorship.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Clock;
import java.time.Duration;
import java.util.HexFormat;

/**
 * Verifies Calendly's {@code Calendly-Webhook-Signature} header ({@code t=<unix seconds>,v1=<hex>}),
 * where {@code v1 = HMAC-SHA256(signingKey, t + "." + rawBody)}.
 *
 * <p>With no signing key configured the scheduling webhook is <b>disabled</b>: every request is
 * refused. There is no unsigned mode, because the webhook changes real sessions.
 */
@Component
public class CalendlyWebhookVerifier {

    /** Calendly's documented replay tolerance is a few minutes. */
    static final Duration TOLERANCE = Duration.ofMinutes(3);

    private final String signingKey;
    private final Clock clock;

    @org.springframework.beans.factory.annotation.Autowired
    public CalendlyWebhookVerifier(@Value("${orvix.scheduling.calendly.signing-key:}") String signingKey) {
        this(signingKey, Clock.systemUTC());
    }

    CalendlyWebhookVerifier(String signingKey, Clock clock) {
        this.signingKey = signingKey;
        this.clock = clock;
    }

    public boolean isConfigured() {
        return signingKey != null && !signingKey.isBlank();
    }

    /** True only when the header is well-formed, fresh, and its HMAC matches the raw body. */
    public boolean verify(String rawBody, String signatureHeader) {
        if (!isConfigured() || rawBody == null || signatureHeader == null) return false;

        String timestamp = null;
        String signature = null;
        for (String part : signatureHeader.split(",")) {
            String p = part.trim();
            if (p.startsWith("t=")) timestamp = p.substring(2);
            else if (p.startsWith("v1=")) signature = p.substring(3);
        }
        if (timestamp == null || signature == null) return false;

        long t;
        try {
            t = Long.parseLong(timestamp);
        } catch (NumberFormatException e) {
            return false;
        }
        long now = clock.instant().getEpochSecond();
        if (Math.abs(now - t) > TOLERANCE.toSeconds()) return false;

        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(signingKey.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] expected = mac.doFinal((timestamp + "." + rawBody).getBytes(StandardCharsets.UTF_8));
            byte[] given = HexFormat.of().parseHex(signature);
            return MessageDigest.isEqual(expected, given);
        } catch (IllegalArgumentException e) {
            return false; // signature is not valid hex
        } catch (Exception e) {
            throw new IllegalStateException("HMAC-SHA256 unavailable", e);
        }
    }
}

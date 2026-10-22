package com.orvix.api.mentorship.service;

import org.junit.jupiter.api.Test;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;
import java.util.HexFormat;

import static org.assertj.core.api.Assertions.assertThat;

class CalendlyWebhookVerifierTest {

    private static final String KEY = "calendly-signing-key-for-tests";
    private static final long NOW = 1_800_000_000L;
    private final CalendlyWebhookVerifier verifier =
            new CalendlyWebhookVerifier(KEY, Clock.fixed(Instant.ofEpochSecond(NOW), ZoneOffset.UTC));

    private static String sign(String key, long t, String body) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
        return "t=" + t + ",v1=" + HexFormat.of().formatHex(mac.doFinal((t + "." + body).getBytes(StandardCharsets.UTF_8)));
    }

    @Test
    void acceptsAFreshCorrectSignature() throws Exception {
        String body = "{\"event\":\"invitee.created\"}";
        assertThat(verifier.verify(body, sign(KEY, NOW, body))).isTrue();
    }

    @Test
    void rejectsTamperedBodyWrongKeyStaleOrMalformedSignatures() throws Exception {
        String body = "{\"event\":\"invitee.created\"}";
        assertThat(verifier.verify(body + " ", sign(KEY, NOW, body))).isFalse();
        assertThat(verifier.verify(body, sign("other-key", NOW, body))).isFalse();
        assertThat(verifier.verify(body, sign(KEY, NOW - 600, body))).isFalse();
        assertThat(verifier.verify(body, "t=abc,v1=zz")).isFalse();
        assertThat(verifier.verify(body, null)).isFalse();
    }

    @Test
    void withoutAKeyNothingVerifies() throws Exception {
        CalendlyWebhookVerifier unconfigured = new CalendlyWebhookVerifier("");
        String body = "{}";
        assertThat(unconfigured.isConfigured()).isFalse();
        assertThat(unconfigured.verify(body, sign("any-key", NOW, body))).isFalse();
    }
}

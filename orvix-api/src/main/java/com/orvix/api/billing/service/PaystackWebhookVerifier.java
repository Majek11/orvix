package com.orvix.api.billing.service;

import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

/**
 * Paystack signs each webhook with HMAC-SHA512 of the request body, keyed with the account's secret
 * key, hex-encoded in {@code x-paystack-signature}. Checked against the raw body, in constant time.
 */
@Component
public class PaystackWebhookVerifier {

    private final BillingSettings settings;

    public PaystackWebhookVerifier(BillingSettings settings) {
        this.settings = settings;
    }

    public boolean isConfigured() {
        return settings.secretKey() != null && !settings.secretKey().isBlank();
    }

    public boolean verify(byte[] rawBody, String signatureHeader) {
        if (!isConfigured() || signatureHeader == null || signatureHeader.isBlank()) return false;
        byte[] expected = sign(rawBody, settings.secretKey());
        byte[] presented;
        try {
            presented = HexFormat.of().parseHex(signatureHeader.trim().toLowerCase());
        } catch (IllegalArgumentException e) {
            return false;
        }
        return MessageDigest.isEqual(expected, presented);
    }

    static byte[] sign(byte[] body, String key) {
        try {
            Mac mac = Mac.getInstance("HmacSHA512");
            mac.init(new SecretKeySpec(key.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
            return mac.doFinal(body);
        } catch (Exception e) {
            throw new IllegalStateException("HMAC-SHA512 unavailable", e);
        }
    }
}

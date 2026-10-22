package com.orvix.api.identity.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.HexFormat;

/**
 * Bearer tokens that the server only ever compares (refresh, email-verification and
 * password-reset tokens) are stored as SHA-256 digests, never in plaintext. A database leak then
 * yields digests that cannot be presented back to the API.
 *
 * <p>Tokens carry 256 bits from {@link SecureRandom}, so an unsalted SHA-256 is sufficient (there is
 * nothing to brute-force). Lookup is by digest, which is equivalent to a constant-time comparison:
 * an attacker cannot learn digest prefixes from response timing in a meaningful way.
 */
public final class TokenHasher {

    private static final SecureRandom RANDOM = new SecureRandom();

    private TokenHasher() {}

    /** A new URL-safe bearer token with 256 bits of entropy. */
    public static String newToken() {
        byte[] bytes = new byte[32];
        RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    /** Hex SHA-256 of the token (64 characters). Matches the V36 migration's in-place hashing. */
    public static String hash(String rawToken) {
        if (rawToken == null) return null;
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(rawToken.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}

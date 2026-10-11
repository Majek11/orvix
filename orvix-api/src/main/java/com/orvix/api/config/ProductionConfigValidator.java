package com.orvix.api.config;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Profile;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;

/**
 * Refuses to start the prod profile with missing, development-default or insecure configuration.
 *
 * <p>Several properties carry public development defaults (in application.yml or in {@code @Value}
 * fallbacks). Without this check a prod instance would silently sign JWTs / Meet tokens or encrypt
 * GitHub tokens with values anyone can read in the repository. Errors name the offending key only,
 * never its value.
 */
@Component
@Profile("prod")
public class ProductionConfigValidator {

    private static final Logger log = LoggerFactory.getLogger(ProductionConfigValidator.class);

    /** Public development defaults that must never be used in prod. */
    static final Set<String> KNOWN_DEV_DEFAULTS = Set.of(
            "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970", // jwt.secret
            "0123456789abcdef0123456789abcdef",                                 // github.encryption-key
            "orvix-dev-webhook-secret",                                         // github.webhook-secret
            "orvix-dev-client-id",                                              // github.client-id
            "orvix-dev-client-secret",                                          // github.client-secret
            "devkey",                                                           // orvix.meet.api-key
            "secretsecretsecretsecretsecretsecretsecret32",                     // orvix.meet.api-secret
            "wss://meet.orvix.dev"                                              // orvix.meet.server-url placeholder
    );

    private final Environment env;

    public ProductionConfigValidator(Environment env) {
        this.env = env;
    }

    @PostConstruct
    void validate() {
        List<String> problems = new ArrayList<>();

        requireSecret(problems, "jwt.secret", 32);
        requireSecret(problems, "github.encryption-key", 32);
        requireSecret(problems, "github.webhook-secret", 16);
        requireSecret(problems, "github.client-id", 1);
        requireSecret(problems, "github.client-secret", 1);

        requirePublicHttpsUrl(problems, "app.frontend-url");
        requirePublicHttpsUrl(problems, "github.redirect-uri");
        String origins = get("cors.allowed-origins");
        if (isBlank(origins)) {
            problems.add("cors.allowed-origins is not set");
        } else {
            for (String origin : origins.split(",")) {
                if (!isPublicHttps(origin.trim())) {
                    problems.add("cors.allowed-origins contains a non-HTTPS or localhost origin");
                    break;
                }
            }
        }

        if (Boolean.parseBoolean(get("orvix.meet.enabled"))) {
            requireSecret(problems, "orvix.meet.api-key", 1);
            requireSecret(problems, "orvix.meet.api-secret", 32);
            String serverUrl = get("orvix.meet.server-url");
            if (isBlank(serverUrl) || KNOWN_DEV_DEFAULTS.contains(serverUrl) || !serverUrl.startsWith("wss://")) {
                problems.add("orvix.meet.server-url must be the wss:// URL of a real LiveKit deployment");
            }
            log.warn("Orvix Meet is ENABLED. Host controls are enforced by the database/token layer only; "
                    + "already-connected participants are not forcibly disconnected until a LiveKit server-SDK "
                    + "LiveKitRoomService replaces the no-op implementation.");
        } else {
            log.warn("Orvix Meet is DISABLED (orvix.meet.enabled=false): meeting tokens will not be issued.");
        }

        if (isBlank(get("spring.mail.host"))) {
            log.warn("No mail provider configured (spring.mail.host). Verification and password-reset emails "
                    + "will NOT be delivered.");
        } else if (isBlank(get("app.mail.from")) || get("app.mail.from").contains("localhost")) {
            problems.add("app.mail.from must be set to a sender address on a verified domain when spring.mail.host is set");
        }

        if (!problems.isEmpty()) {
            throw new IllegalStateException("Refusing to start with insecure production configuration:\n - "
                    + String.join("\n - ", problems));
        }
        log.info("Production configuration validated.");
    }

    private void requireSecret(List<String> problems, String key, int minBytes) {
        String value = get(key);
        if (isBlank(value)) {
            problems.add(key + " is not set");
        } else if (KNOWN_DEV_DEFAULTS.contains(value)) {
            problems.add(key + " is set to a public development default");
        } else if (value.getBytes(StandardCharsets.UTF_8).length < minBytes) {
            problems.add(key + " must be at least " + minBytes + " bytes");
        }
    }

    private void requirePublicHttpsUrl(List<String> problems, String key) {
        String value = get(key);
        if (isBlank(value)) {
            problems.add(key + " is not set");
        } else if (!isPublicHttps(value)) {
            problems.add(key + " must be an https:// URL that is not localhost");
        }
    }

    /** Reads a property; an unresolvable placeholder (e.g. ${JWT_SECRET} with no env var) counts as unset. */
    private String get(String key) {
        try {
            return env.getProperty(key);
        } catch (IllegalArgumentException unresolved) {
            return null;
        }
    }

    private static boolean isPublicHttps(String url) {
        return url.startsWith("https://") && !url.contains("localhost") && !url.contains("127.0.0.1");
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}

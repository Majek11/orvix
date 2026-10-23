package com.orvix.api.ops;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.ProductionConfigValidator;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.identity.service.AuthEmailSender;
import com.orvix.api.identity.service.OrvixEmail;
import com.orvix.api.billing.paystack.PaystackClient;
import com.orvix.api.billing.paystack.PaystackException;
import com.orvix.api.billing.service.BillingSettings;
import com.orvix.api.mentor.provider.EngineeringIntelligenceProvider;
import com.orvix.api.mentor.provider.MentorUnavailableException;
import com.orvix.api.mentorship.service.LiveKitRoomService;
import com.orvix.api.mentorship.service.MeetProviderException;
import com.orvix.api.ops.IntegrationStatus.State;
import io.sentry.Sentry;
import io.sentry.SentryLevel;
import io.sentry.protocol.SentryId;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationInfo;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * What an administrator needs to know before and after plugging in production credentials: for each
 * external integration, whether it is configured, whether the configuration is valid, and (on request)
 * whether the real service accepts it.
 *
 * <p>Nothing here ever returns or logs a secret value. Reports name environment variables and show
 * only public values (URLs, hostnames, sender address, OAuth client ID). Live checks are read-only
 * against the provider, except "send a test email", which goes to the requesting admin's own address.
 */
@Service
public class IntegrationStatusService {

    private static final Logger log = LoggerFactory.getLogger(IntegrationStatusService.class);
    private static final Duration HTTP_TIMEOUT = Duration.ofSeconds(8);
    /** Keys whose code falls back to a public development value when unset (see the @Value defaults). */
    private static final java.util.Set<String> CODE_FALLBACKS = java.util.Set.of(
            "jwt.secret", "github.encryption-key", "github.webhook-secret", "github.client-id", "github.client-secret");

    private final Environment env;
    private final UserRepository userRepository;
    private final LiveKitRoomService meetProvider;
    private final EngineeringIntelligenceProvider mentorProvider;
    private final ObjectProvider<PaystackClient> paystack;
    private final ObjectProvider<BillingSettings> billing;
    private final IntegrationSignals signals;
    private final ObjectProvider<JavaMailSender> mailSender;
    private final ObjectProvider<JdbcTemplate> jdbc;
    private final ObjectProvider<Flyway> flyway;
    private final ObjectMapper objectMapper;
    private final String githubTokenUrl;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(HTTP_TIMEOUT).build();

    public IntegrationStatusService(Environment env,
                                    UserRepository userRepository,
                                    LiveKitRoomService meetProvider,
                                    EngineeringIntelligenceProvider mentorProvider,
                                    ObjectProvider<PaystackClient> paystack,
                                    ObjectProvider<BillingSettings> billing,
                                    IntegrationSignals signals,
                                    ObjectProvider<JavaMailSender> mailSender,
                                    ObjectProvider<JdbcTemplate> jdbc,
                                    ObjectProvider<Flyway> flyway,
                                    ObjectMapper objectMapper,
                                    @Value("${orvix.integrations.github-token-url:https://github.com/login/oauth/access_token}")
                                    String githubTokenUrl) {
        this.env = env;
        this.userRepository = userRepository;
        this.meetProvider = meetProvider;
        this.mentorProvider = mentorProvider;
        this.paystack = paystack;
        this.billing = billing;
        this.signals = signals;
        this.mailSender = mailSender;
        this.jdbc = jdbc;
        this.flyway = flyway;
        this.objectMapper = objectMapper;
        this.githubTokenUrl = githubTokenUrl;
    }

    // ── Admin API ────────────────────────────────────────────────────────────────

    /** Configuration report for every integration. No calls to external services. */
    public List<IntegrationStatus> report(UUID adminId, String apiBaseUrl) {
        requireAdmin(adminId);
        return configReport(apiBaseUrl);
    }

    /** Runs the live check for one integration against the real service. */
    public IntegrationStatus check(UUID adminId, String key, String apiBaseUrl) {
        requireAdmin(adminId);
        IntegrationStatus base = find(key, apiBaseUrl);
        if (!base.liveCheck()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "This integration has no live check.");
        }
        // A configuration that is already known to be wrong (or absent) is reported as such.
        if (base.state() == State.OFF || base.state() == State.MISCONFIGURED) return base;
        IntegrationStatus result = switch (key) {
            case "database" -> checkDatabase(base);
            case "email" -> checkEmail(base);
            case "meet" -> checkMeet(base);
            case "ai_mentor" -> checkMentor(base);
            case "payments" -> checkPayments(base);
            case "github_oauth" -> checkGitHubOAuth(base);
            case "error_monitoring" -> checkErrorMonitoring(base);
            default -> base;
        };
        log.info("[Integrations] Live check of {} by admin [{}]: {}", key, adminId, result.state());
        return result;
    }

    /** Sends a test email to the requesting administrator's own address (and nowhere else). */
    public IntegrationStatus sendTestEmail(UUID adminId, String apiBaseUrl) {
        User admin = requireAdmin(adminId);
        IntegrationStatus base = find("email", apiBaseUrl);
        if (base.state() == State.OFF || base.state() == State.MISCONFIGURED) return base;
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender == null) return base.with(State.OFF, "No mail sender is configured.");
        try {
            // Same template as the real emails, so the admin sees what engineers will receive.
            sender.send(AuthEmailSender.message(get("app.mail.from"), admin.getEmail(), OrvixEmail.builder("Orvix test email")
                    .preheader("Email delivery from Orvix is working.")
                    .eyebrow("integrations")
                    .heading("Email delivery works")
                    .paragraph("This is a test email from Orvix, sent from the admin integration status page.")
                    .paragraph("If it arrived in your inbox (not spam), verification, password-reset and review emails "
                            + "will be delivered too.")
                    .footnote("You're receiving this because you clicked \"Send test email\" as an Orvix admin.")
                    .build()));
            log.info("[Integrations] Test email sent to admin [{}]", adminId);
            return base.with(State.OK, "The SMTP server accepted a test email to " + admin.getEmail()
                    + ". Check it arrived in the inbox, not in spam.");
        } catch (RuntimeException e) {
            log.warn("[Integrations] Test email failed: {}", e.getClass().getSimpleName());
            return base.with(State.FAILING, "The SMTP server refused the test email: " + safeMessage(e));
        }
    }

    // ── Configuration report ─────────────────────────────────────────────────────

    /** Also used for the startup summary in the log. */
    public List<IntegrationStatus> configReport(String apiBaseUrl) {
        String api = apiBaseUrl != null ? apiBaseUrl : get("orvix.public-api-url");
        List<IntegrationStatus> all = new ArrayList<>();
        all.add(database());
        all.add(coreSecrets());
        all.add(webProxy());
        all.add(email());
        all.add(githubOAuth());
        all.add(githubWebhook(api));
        all.add(meet(api));
        all.add(aiMentor());
        all.add(payments(api));
        all.add(calendly(api));
        all.add(errorMonitoring());
        return all;
    }

    private IntegrationStatus find(String key, String apiBaseUrl) {
        return configReport(apiBaseUrl).stream().filter(s -> s.key().equals(key)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Unknown integration."));
    }

    private IntegrationStatus database() {
        Map<String, String> details = new LinkedHashMap<>();
        put(details, "host", jdbcHost(get("spring.datasource.url")));
        return new IntegrationStatus("database", "Database (PostgreSQL)", State.CONFIGURED, true,
                "Connected at startup; the API cannot run without it. The live check shows the schema version.",
                List.of("PGHOST", "PGDATABASE", "PGUSER", "PGPASSWORD"), details, true);
    }

    private IntegrationStatus coreSecrets() {
        Problems p = new Problems();
        p.secret("jwt.secret", "JWT_SECRET", 32);
        p.secret("github.encryption-key", "GITHUB_ENCRYPTION_KEY", 32);
        return p.result(new IntegrationStatus("core_secrets", "Signing and encryption keys", State.CONFIGURED, true,
                "Session signing key and the key that encrypts stored GitHub tokens are set.",
                List.of("JWT_SECRET", "GITHUB_ENCRYPTION_KEY"), Map.of(), false));
    }

    private IntegrationStatus webProxy() {
        Problems p = new Problems();
        p.secret("orvix.bff.shared-secret", "ORVIX_BFF_SHARED_SECRET", 32);
        if (isProd()) {
            if (!isPublicHttps(frontendUrl())) p.problem("APP_FRONTEND_URL must be the site's https:// URL");
            String origins = get("cors.allowed-origins");
            if (isBlank(origins) || !java.util.Arrays.stream(origins.split(",")).map(String::trim).allMatch(IntegrationStatusService::isPublicHttps)) {
                p.problem("CORS_ALLOWED_ORIGINS must list only the site's https:// origins");
            }
        }
        Map<String, String> details = new LinkedHashMap<>();
        put(details, "frontendUrl", frontendUrl());
        put(details, "allowedOrigins", get("cors.allowed-origins"));
        IntegrationSignals.Snapshot traffic = signals.snapshot(IntegrationSignals.Source.WEB_PROXY);
        addTraffic(details, "proxiedRequests", traffic);

        IntegrationStatus status = p.result(new IntegrationStatus("web_proxy", "Web app ↔ API link", State.CONFIGURED, true,
                "Shared secret is set. No request from the web app's proxy has been seen since this server started; "
                        + "if you are using the web app right now, ORVIX_BFF_SHARED_SECRET is missing on the web app.",
                List.of("ORVIX_BFF_SHARED_SECRET (API and web app, same value)", "APP_FRONTEND_URL", "CORS_ALLOWED_ORIGINS",
                        "ORVIX_API_URL (web app)"), details, false));
        if (status.state() != State.CONFIGURED) return status;
        if (traffic.failingNow()) {
            return status.with(State.MISCONFIGURED, "The web app is sending a different ORVIX_BFF_SHARED_SECRET (last rejected "
                    + traffic.lastRejected() + "). Set the same value on the API and the web app.");
        }
        if (traffic.accepted() > 0) {
            return status.with(State.OK, "The web app's proxy presents the right shared secret (seen in live traffic).");
        }
        return status;
    }

    private IntegrationStatus email() {
        Map<String, String> details = new LinkedHashMap<>();
        String host = get("spring.mail.host");
        put(details, "smtpHost", host);
        put(details, "smtpPort", get("spring.mail.port"));
        put(details, "from", get("app.mail.from"));
        List<String> vars = List.of("SPRING_MAIL_HOST", "SPRING_MAIL_PORT", "SPRING_MAIL_USERNAME", "SPRING_MAIL_PASSWORD", "APP_MAIL_FROM");
        IntegrationStatus base = new IntegrationStatus("email", "Email (SMTP)", State.CONFIGURED, true,
                "SMTP is set. Run the live check, then send yourself a test email.", vars, details, true);
        if (isBlank(host)) {
            return base.with(State.OFF, "Not configured. Verification and password-reset emails are not sent, "
                    + "so new accounts cannot be verified and nobody can finish signing up.");
        }
        Problems p = new Problems();
        String from = get("app.mail.from");
        if (isBlank(from) || from.contains("localhost")) p.problem("APP_MAIL_FROM must be an address on your verified sending domain");
        if (isProd() && Boolean.parseBoolean(get("app.mail.log-links"))) p.problem("APP_MAIL_LOG_LINKS must be false in production");
        return p.result(base);
    }

    private IntegrationStatus githubOAuth() {
        Problems p = new Problems();
        p.secret("github.client-id", "GITHUB_CLIENT_ID", 1);
        p.secret("github.client-secret", "GITHUB_CLIENT_SECRET", 1);
        Map<String, String> details = new LinkedHashMap<>();
        put(details, "callbackUrl", frontendUrl().replaceAll("/+$", "") + "/github/callback");
        // The client ID is public (it appears in every OAuth redirect); it helps confirm the right app is configured.
        String clientId = get("github.client-id");
        if (!isBlank(clientId) && !ProductionConfigValidator.KNOWN_DEV_DEFAULTS.contains(clientId)) put(details, "clientId", clientId);
        return p.result(new IntegrationStatus("github_oauth", "GitHub sign-in and repository connect", State.CONFIGURED, true,
                "Client ID and secret are set. The OAuth App's callback URL must be exactly the callbackUrl below.",
                List.of("GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET", "APP_FRONTEND_URL"), details, true));
    }

    private IntegrationStatus githubWebhook(String api) {
        Problems p = new Problems();
        p.secret("github.webhook-secret", "GITHUB_WEBHOOK_SECRET", 16);
        Map<String, String> details = new LinkedHashMap<>();
        put(details, "webhookUrl", api == null ? null : api + "/api/v1/github/webhook");
        IntegrationSignals.Snapshot traffic = signals.snapshot(IntegrationSignals.Source.GITHUB_WEBHOOK);
        addTraffic(details, "webhooks", traffic);
        IntegrationStatus status = p.result(new IntegrationStatus("github_webhook", "GitHub webhook", State.CONFIGURED, true,
                "Webhook secret is set. No signed GitHub webhook has arrived since this server started.",
                List.of("GITHUB_WEBHOOK_SECRET"), details, false));
        return withWebhookTraffic(status, traffic, "GitHub", "GITHUB_WEBHOOK_SECRET");
    }

    private IntegrationStatus meet(String api) {
        boolean enabled = Boolean.parseBoolean(get("orvix.meet.enabled"));
        Map<String, String> details = new LinkedHashMap<>();
        put(details, "provider", meetProvider.providerName());
        put(details, "serverUrl", get("orvix.meet.server-url"));
        put(details, "webhookUrl", api == null ? null : api + "/api/v1/meet/livekit/webhook");
        IntegrationSignals.Snapshot traffic = signals.snapshot(IntegrationSignals.Source.LIVEKIT_WEBHOOK);
        addTraffic(details, "webhooks", traffic);
        List<String> vars = List.of("ORVIX_MEET_ENABLED=true", "ORVIX_MEET_PROVIDER=livekit", "ORVIX_MEET_SERVER_URL",
                "ORVIX_MEET_API_KEY", "ORVIX_MEET_API_SECRET", "ORVIX_CSP_CONNECT_SRC (web app, at build time)");
        IntegrationStatus base = new IntegrationStatus("meet", "Orvix Meet (LiveKit)", State.CONFIGURED, false,
                "LiveKit is configured. No signed LiveKit webhook has arrived since this server started: point LiveKit's "
                        + "webhook at the webhookUrl below, or removed participants are only evicted by the periodic check.",
                vars, details, true);

        if (!meetProvider.isProviderEnabled()) {
            return base.with(State.OFF, "Not configured. Sessions can be booked, but the live meeting room is unavailable.");
        }
        if (!enabled) {
            return base.with(State.OFF, "LiveKit credentials are loaded, but ORVIX_MEET_ENABLED=false: meetings are switched off.");
        }
        Problems p = new Problems();
        p.secret("orvix.meet.api-key", "ORVIX_MEET_API_KEY", 1);
        p.secret("orvix.meet.api-secret", "ORVIX_MEET_API_SECRET", 32);
        String serverUrl = get("orvix.meet.server-url");
        if (isProd() && (isBlank(serverUrl) || !serverUrl.startsWith("wss://"))) {
            p.problem("ORVIX_MEET_SERVER_URL must be the wss:// URL of your LiveKit project");
        }
        IntegrationStatus status = p.result(base);
        return withWebhookTraffic(status, traffic, "LiveKit", "ORVIX_MEET_API_KEY / ORVIX_MEET_API_SECRET");
    }

    private IntegrationStatus aiMentor() {
        Map<String, String> details = new LinkedHashMap<>();
        put(details, "provider", mentorProvider.providerName());
        put(details, "model", get("orvix.mentor.model"));
        put(details, "effort", get("orvix.mentor.effort"));
        put(details, "monthlyLimitPerEngineer", get("orvix.mentor.monthly-limit"));
        List<String> vars = List.of("ORVIX_MENTOR_PROVIDER=claude", "ANTHROPIC_API_KEY", "ORVIX_MENTOR_MODEL (optional)",
                "ORVIX_MENTOR_MONTHLY_LIMIT (optional)");
        IntegrationStatus base = new IntegrationStatus("ai_mentor", "AI mentor (Claude)", State.CONFIGURED, false,
                "Claude answers mentor questions. The live check asks Anthropic about the model (no tokens are used).",
                vars, details, true);
        return switch (mentorProvider.providerName()) {
            case "claude" -> base;
            case "mock" -> base.with(isProd() ? State.MISCONFIGURED : State.CONFIGURED,
                    "Scripted replies for local development (ORVIX_MENTOR_PROVIDER=mock). Not a real mentor.");
            default -> base.with(State.OFF, "Not configured. Engineers are told the AI mentor isn't switched on yet.");
        };
    }

    private IntegrationStatus payments(String api) {
        BillingSettings settings = billing.getIfAvailable();
        Map<String, String> details = new LinkedHashMap<>();
        put(details, "webhookUrl", api == null ? null : api + "/api/v1/billing/paystack/webhook");
        put(details, "planNGN", get("orvix.billing.paystack.plan-pro-ngn"));
        put(details, "planUSD", get("orvix.billing.paystack.plan-pro-usd"));
        put(details, "paidPlansStart", get("orvix.billing.paid-plans-start"));
        IntegrationSignals.Snapshot traffic = signals.snapshot(IntegrationSignals.Source.PAYSTACK_WEBHOOK);
        addTraffic(details, "webhooks", traffic);
        List<String> vars = List.of("ORVIX_BILLING_PROVIDER=paystack", "PAYSTACK_SECRET_KEY", "PAYSTACK_PLAN_PRO_NGN",
                "PAYSTACK_PLAN_PRO_USD", "ORVIX_PAID_PLANS_START");
        IntegrationStatus base = new IntegrationStatus("payments", "Payments (Paystack)", State.CONFIGURED, false,
                "Engineers can subscribe to Pro. No signed Paystack webhook has arrived since this server started: set the "
                        + "webhook URL below in Paystack (Settings -> API Keys & Webhooks), or renewals are not recorded.",
                vars, details, true);
        if (settings == null || !"paystack".equals(settings.provider())) {
            return base.with(State.OFF, "Not configured. Nobody can subscribe, and nothing is restricted.");
        }
        if (!settings.available()) {
            return base.with(State.MISCONFIGURED, "Paystack is selected but the secret key or the Pro plan codes are missing.");
        }
        String key = get("orvix.billing.paystack.secret-key");
        if (isProd() && key != null && key.startsWith("sk_test_")) {
            put(details, "mode", "TEST: no real money moves");
        }
        return withWebhookTraffic(base, traffic, "Paystack", "PAYSTACK_SECRET_KEY");
    }

    private IntegrationStatus calendly(String api) {
        Map<String, String> details = new LinkedHashMap<>();
        put(details, "webhookUrl", api == null ? null : api + "/api/v1/integrations/scheduling/webhook");
        IntegrationSignals.Snapshot traffic = signals.snapshot(IntegrationSignals.Source.CALENDLY_WEBHOOK);
        addTraffic(details, "webhooks", traffic);
        IntegrationStatus base = new IntegrationStatus("calendly", "Calendly webhook", State.CONFIGURED, false,
                "Signing key is set. No signed Calendly webhook has arrived since this server started.",
                List.of("CALENDLY_WEBHOOK_SIGNING_KEY"), details, false);
        if (isBlank(get("orvix.scheduling.calendly.signing-key"))) {
            return base.with(State.OFF, "Not configured. Booking still works through Orvix; Calendly's own booking "
                    + "events (reschedules, cancellations) are not received.");
        }
        return withWebhookTraffic(base, traffic, "Calendly", "CALENDLY_WEBHOOK_SIGNING_KEY");
    }

    private IntegrationStatus errorMonitoring() {
        String dsn = get("sentry.dsn");
        Map<String, String> details = new LinkedHashMap<>();
        put(details, "environment", get("sentry.environment"));
        List<String> vars = List.of("SENTRY_DSN", "SENTRY_ENVIRONMENT", "NEXT_PUBLIC_SENTRY_DSN (web app, at build time)");
        IntegrationStatus base = new IntegrationStatus("error_monitoring", "Error monitoring (Sentry)", State.CONFIGURED, false,
                "Server errors are reported to Sentry. The live check sends one test event.", vars, details, true);
        if (isBlank(dsn)) {
            return base.with(State.OFF, "Not configured. Unhandled server errors are only visible in the host's logs.");
        }
        URI uri = parse(dsn);
        boolean schemeOk = uri != null && ("https".equals(uri.getScheme()) || (!isProd() && "http".equals(uri.getScheme())));
        if (!schemeOk || uri.getUserInfo() == null || uri.getHost() == null) {
            return base.with(State.MISCONFIGURED, "SENTRY_DSN is not a valid Sentry DSN (https://<key>@<host>/<project>).");
        }
        put(details, "ingestHost", uri.getHost());
        return base;
    }

    // ── Live checks ──────────────────────────────────────────────────────────────

    private IntegrationStatus checkDatabase(IntegrationStatus base) {
        try {
            JdbcTemplate template = jdbc.getIfAvailable();
            if (template != null) template.queryForObject("select 1", Integer.class);
            Map<String, String> details = new LinkedHashMap<>(base.details());
            Flyway f = flyway.getIfAvailable();
            String summary = "Connected.";
            if (f != null) {
                MigrationInfo current = f.info().current();
                int pending = f.info().pending().length;
                put(details, "schemaVersion", current == null ? null : "V" + current.getVersion());
                put(details, "pendingMigrations", String.valueOf(pending));
                summary = "Connected; schema at " + (current == null ? "no version" : "V" + current.getVersion())
                        + (pending == 0 ? ", no pending migrations." : ", " + pending + " migration(s) pending.");
            }
            return withDetails(base, State.OK, summary, details);
        } catch (RuntimeException e) {
            return base.with(State.FAILING, "The database did not answer: " + e.getClass().getSimpleName());
        }
    }

    private IntegrationStatus checkEmail(IntegrationStatus base) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (!(sender instanceof JavaMailSenderImpl impl)) {
            return base.with(State.CONFIGURED, "Mail is configured with a sender that cannot be tested without sending; use \"Send test email\".");
        }
        try {
            impl.testConnection();
            return base.with(State.OK, "The SMTP server accepted the connection and the credentials. No email was sent.");
        } catch (Exception e) {
            return base.with(State.FAILING, "The SMTP server refused the connection or the credentials: " + safeMessage(e));
        }
    }

    private IntegrationStatus checkMentor(IntegrationStatus base) {
        if (!"claude".equals(mentorProvider.providerName())) return base;
        try {
            mentorProvider.checkConnection();
            return base.with(State.OK, "Anthropic accepted the API key and knows the model.");
        } catch (MentorUnavailableException e) {
            return base.with(State.FAILING, e.getMessage());
        }
    }

    private IntegrationStatus checkPayments(IntegrationStatus base) {
        PaystackClient client = paystack.getIfAvailable();
        if (client == null) return base;
        try {
            client.checkConnection();
            return base.with(State.OK, "Paystack accepted the secret key.");
        } catch (PaystackException e) {
            return base.with(State.FAILING, e.getMessage());
        }
    }

    private IntegrationStatus checkMeet(IntegrationStatus base) {
        try {
            meetProvider.checkConnection();
            String summary = "LiveKit accepted the API key and secret.";
            if (signals.snapshot(IntegrationSignals.Source.LIVEKIT_WEBHOOK).accepted() == 0) {
                summary += " No LiveKit webhook has arrived yet: point the project's webhook at the webhookUrl below.";
            }
            return base.with(State.OK, summary);
        } catch (MeetProviderException e) {
            return base.with(State.FAILING, e.getMessage());
        }
    }

    /**
     * Exchanges a deliberately invalid authorization code. GitHub checks the client credentials first:
     * an unknown client ID gets HTTP 404 "Not Found", a known ID with the wrong secret gets
     * {@code incorrect_client_credentials} (both observed 2026-10-18), and valid credentials get
     * {@code bad_verification_code} (GitHub's documented answer for a bad code).
     * No token is issued and no user is involved.
     */
    private IntegrationStatus checkGitHubOAuth(IntegrationStatus base) {
        String form = "client_id=" + enc(orDefault(get("github.client-id"), "orvix-dev-client-id"))
                + "&client_secret=" + enc(orDefault(get("github.client-secret"), "orvix-dev-client-secret"))
                + "&code=orvix-integration-check";
        HttpRequest request = HttpRequest.newBuilder(URI.create(githubTokenUrl))
                .timeout(HTTP_TIMEOUT)
                .header("Accept", "application/json")
                .header("Content-Type", "application/x-www-form-urlencoded")
                .POST(HttpRequest.BodyPublishers.ofString(form))
                .build();
        try {
            HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
            JsonNode body = objectMapper.readTree(response.body());
            String error = body.path("error").asText("");
            return switch (error) {
                case "bad_verification_code" -> base.with(State.OK,
                        "GitHub accepted the client ID and secret. Make sure the OAuth App's callback URL is exactly the callbackUrl below.");
                case "incorrect_client_credentials" -> base.with(State.FAILING,
                        "GitHub rejected the client ID or secret (incorrect_client_credentials).");
                // GitHub answers an unknown client ID with HTTP 404 {"error":"Not Found"}.
                case "Not Found" -> base.with(State.FAILING, "GitHub does not know this client ID: check GITHUB_CLIENT_ID.");
                case "" -> base.with(State.FAILING, "GitHub gave an unexpected answer (HTTP " + response.statusCode() + ").");
                default -> base.with(State.FAILING, "GitHub answered \"" + truncate(error, 60) + "\".");
            };
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return base.with(State.FAILING, "The check was interrupted.");
        } catch (Exception e) {
            return base.with(State.FAILING, "Could not reach GitHub: " + e.getClass().getSimpleName());
        }
    }

    private IntegrationStatus checkErrorMonitoring(IntegrationStatus base) {
        if (!Sentry.isEnabled()) {
            return base.with(State.FAILING, "SENTRY_DSN is set but the Sentry SDK is not running. Restart the API after setting it.");
        }
        SentryId id = Sentry.captureMessage("Orvix integration check: test event sent by an administrator", SentryLevel.INFO);
        Sentry.flush(3000);
        // Delivery is asynchronous, so this cannot confirm receipt; the admin confirms in Sentry.
        return base.with(State.CONFIGURED, "Sent test event " + id + ". Confirm it appears in Sentry within a minute.");
    }

    // ── Helpers ──────────────────────────────────────────────────────────────────

    private User requireAdmin(UUID userId) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null || user.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("Only administrators can view integration status.");
        }
        return user;
    }

    /** Collects configuration problems; in development, public dev defaults are notes rather than problems. */
    private final class Problems {
        final List<String> problems = new ArrayList<>();
        final List<String> notes = new ArrayList<>();

        void problem(String p) {
            problems.add(p);
        }

        void secret(String key, String envVar, int minBytes) {
            String value = get(key);
            if (isBlank(value) && !isProd() && CODE_FALLBACKS.contains(key)) {
                notes.add(envVar + " is not set, so the built-in development value is used (production refuses to start without it)");
            } else if (isBlank(value)) {
                problems.add(envVar + " is not set");
            } else if (ProductionConfigValidator.KNOWN_DEV_DEFAULTS.contains(value)) {
                if (isProd()) problems.add(envVar + " is a public development value");
                else notes.add(envVar + " uses a public development value (fine locally; production refuses it)");
            } else if (value.getBytes(StandardCharsets.UTF_8).length < minBytes) {
                problems.add(envVar + " must be at least " + minBytes + " bytes");
            }
        }

        IntegrationStatus result(IntegrationStatus base) {
            if (!problems.isEmpty()) return base.with(State.MISCONFIGURED, String.join(". ", problems) + ".");
            if (!notes.isEmpty()) return base.with(base.state(), base.summary() + " Note: " + String.join("; ", notes) + ".");
            return base;
        }
    }

    private IntegrationStatus withWebhookTraffic(IntegrationStatus status, IntegrationSignals.Snapshot traffic,
                                                 String provider, String secretVars) {
        if (status.state() != State.CONFIGURED) return status;
        if (traffic.failingNow()) {
            return status.with(State.MISCONFIGURED, provider + " webhooks are being rejected (last at " + traffic.lastRejected()
                    + "): they are signed with a different secret than " + secretVars + ".");
        }
        if (traffic.accepted() > 0) {
            return status.with(State.OK, "Signed " + provider + " webhooks are arriving (last at " + traffic.lastAccepted() + ").");
        }
        return status;
    }

    private static void addTraffic(Map<String, String> details, String label, IntegrationSignals.Snapshot s) {
        details.put(label + "Accepted", String.valueOf(s.accepted()));
        details.put(label + "Rejected", String.valueOf(s.rejected()));
        put(details, "lastAccepted", s.lastAccepted() == null ? null : s.lastAccepted().toString());
        put(details, "lastRejected", s.lastRejected() == null ? null : s.lastRejected().toString());
    }

    private static IntegrationStatus withDetails(IntegrationStatus base, State state, String summary, Map<String, String> details) {
        return new IntegrationStatus(base.key(), base.name(), state, base.requiredForLaunch(), summary,
                base.envVars(), details, base.liveCheck());
    }

    /** Same fallback as the services that build links with it (GitHub OAuth, email). */
    private String frontendUrl() {
        String url = get("app.frontend-url");
        return isBlank(url) ? "http://localhost:3000" : url;
    }

    private boolean isProd() {
        return env.acceptsProfiles(Profiles.of("prod"));
    }

    /** Reads a property; an unresolvable placeholder counts as unset. */
    private String get(String key) {
        try {
            return env.getProperty(key);
        } catch (IllegalArgumentException unresolved) {
            return null;
        }
    }

    private static void put(Map<String, String> details, String key, String value) {
        if (value != null && !value.isBlank()) details.put(key, value);
    }

    /** "jdbc:postgresql://host:5432/db?..." → "host:5432". */
    static String jdbcHost(String url) {
        if (url == null) return null;
        int start = url.indexOf("//");
        if (start < 0) return null;
        int end = url.indexOf('/', start + 2);
        return end < 0 ? url.substring(start + 2) : url.substring(start + 2, end);
    }

    /**
     * An exception's message for display: SMTP errors carry the server's reply (e.g. "535 Authentication
     * failed"), which is useful and never contains our credentials. Anything that looks like a URL with
     * user info is cut, and the text is shortened.
     */
    static String safeMessage(Throwable e) {
        Throwable root = e;
        while (root.getCause() != null && root.getCause() != root) root = root.getCause();
        String msg = root.getMessage() != null ? root.getMessage() : e.getMessage();
        if (msg == null) return e.getClass().getSimpleName();
        msg = msg.replaceAll("[a-z]+://[^\\s@/]+@", "<redacted>@").replaceAll("\\s+", " ").trim();
        return truncate(msg, 200);
    }

    private static String truncate(String s, int max) {
        return s.length() > max ? s.substring(0, max) + "…" : s;
    }

    private static String orDefault(String value, String fallback) {
        return isBlank(value) ? fallback : value;
    }

    private static String enc(String s) {
        return URLEncoder.encode(s == null ? "" : s, StandardCharsets.UTF_8);
    }

    private static URI parse(String s) {
        try {
            return URI.create(s.trim());
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static boolean isPublicHttps(String url) {
        return url != null && url.startsWith("https://") && !url.contains("localhost") && !url.contains("127.0.0.1");
    }

    private static boolean isBlank(String s) {
        return s == null || s.isBlank();
    }
}

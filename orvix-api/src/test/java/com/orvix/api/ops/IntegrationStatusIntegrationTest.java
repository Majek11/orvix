package com.orvix.api.ops;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.sun.net.httpserver.HttpServer;
import io.sentry.Sentry;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.InetSocketAddress;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.zip.GZIPInputStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Admin integration status against real services where they can run locally: PostgreSQL, a Mailpit
 * SMTP server, and stand-ins for GitHub's token endpoint and Sentry's ingest endpoint that record
 * exactly what the API sends them.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@DirtiesContext
class IntegrationStatusIntegrationTest {

    private static final String JWT_SECRET = "it-jwt-" + "a".repeat(40);
    private static final String GITHUB_SECRET = "gh-it-client-secret-value";
    private static final String BFF_SECRET = "it-bff-shared-secret-" + "b".repeat(20);
    private static final String SENTRY_KEY = "it0sentry0public0key";

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Container
    static GenericContainer<?> mailpit = new GenericContainer<>("axllent/mailpit:v1.27").withExposedPorts(1025, 8025);

    /** Stands in for github.com/login/oauth/access_token and Sentry's envelope endpoint. */
    static final HttpServer stub;
    static final List<String> sentryEnvelopes = new CopyOnWriteArrayList<>();

    static {
        try {
            stub = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        stub.createContext("/login/oauth/access_token", ex -> {
            String form = new String(ex.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            String body = form.contains("client_secret=" + GITHUB_SECRET)
                    ? "{\"error\":\"bad_verification_code\"}" : "{\"error\":\"incorrect_client_credentials\"}";
            byte[] bytes = body.getBytes(StandardCharsets.UTF_8);
            ex.getResponseHeaders().add("Content-Type", "application/json");
            ex.sendResponseHeaders(200, bytes.length);
            ex.getResponseBody().write(bytes);
            ex.close();
        });
        stub.createContext("/api/", ex -> {
            InputStream in = ex.getRequestBody();
            if ("gzip".equalsIgnoreCase(ex.getRequestHeaders().getFirst("Content-Encoding"))) {
                in = new GZIPInputStream(new ByteArrayInputStream(in.readAllBytes()));
            }
            sentryEnvelopes.add(new String(in.readAllBytes(), StandardCharsets.UTF_8));
            ex.sendResponseHeaders(200, -1);
            ex.close();
        });
        stub.start();
    }

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry r) {
        String stubUrl = "http://127.0.0.1:" + stub.getAddress().getPort();
        r.add("jwt.secret", () -> JWT_SECRET);
        r.add("spring.mail.host", mailpit::getHost);
        r.add("spring.mail.port", () -> mailpit.getMappedPort(1025));
        r.add("app.mail.from", () -> "Orvix <no-reply@orvix.test>");
        r.add("github.client-id", () -> "Iv1.it-client-id");
        r.add("github.client-secret", () -> GITHUB_SECRET);
        r.add("orvix.integrations.github-token-url", () -> stubUrl + "/login/oauth/access_token");
        r.add("orvix.bff.shared-secret", () -> BFF_SECRET);
        r.add("sentry.dsn", () -> "http://" + SENTRY_KEY + "@127.0.0.1:" + stub.getAddress().getPort() + "/1");
    }

    @AfterAll
    static void stopStub() {
        Sentry.close();
        stub.stop(0);
    }

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired JwtService jwtService;
    @Autowired UserRepository userRepository;

    User admin;
    User engineer;

    @BeforeEach
    void setUp() {
        admin = user(Role.ADMIN);
        engineer = user(Role.ENGINEER);
    }

    private User user(Role role) {
        return userRepository.save(new User(UUID.randomUUID(), role.name().toLowerCase() + "-" + UUID.randomUUID() + "@t.dev",
                "h", "First", "Last", true, role, LocalDateTime.now()));
    }

    private String bearer(User u) {
        return "Bearer " + jwtService.generateToken(userRepository.findById(u.getId()).orElseThrow());
    }

    private String call(User u, MockHttpServletRequestBuilder req, int expectedStatus) throws Exception {
        return mockMvc.perform(req.header("Authorization", bearer(u)))
                .andExpect(status().is(expectedStatus)).andReturn().getResponse().getContentAsString();
    }

    private JsonNode integration(String reportJson, String key) throws Exception {
        for (JsonNode n : objectMapper.readTree(reportJson)) if (n.get("key").asText().equals(key)) return n;
        throw new AssertionError("no integration " + key);
    }

    @Test
    void onlyAdministratorsCanSeeOrRunChecks() throws Exception {
        mockMvc.perform(get("/api/v1/admin/integrations")).andExpect(status().isUnauthorized());
        call(engineer, get("/api/v1/admin/integrations"), 403);
        call(engineer, post("/api/v1/admin/integrations/email/check"), 403);
        call(engineer, post("/api/v1/admin/integrations/email/test"), 403);
    }

    @Test
    void reportCoversEveryIntegrationAndNeverContainsSecretValues() throws Exception {
        String json = call(admin, get("/api/v1/admin/integrations"), 200);
        List<String> keys = objectMapper.readTree(json).findValuesAsText("key");
        assertThat(keys).containsExactly("database", "core_secrets", "web_proxy", "email", "github_oauth",
                "github_webhook", "meet", "ai_mentor", "payments", "calendly", "error_monitoring");
        assertThat(json).doesNotContain(JWT_SECRET, GITHUB_SECRET, BFF_SECRET, SENTRY_KEY);

        assertThat(integration(json, "meet").get("state").asText()).isEqualTo("OFF");
        assertThat(integration(json, "calendly").get("state").asText()).isEqualTo("OFF");
        assertThat(integration(json, "github_oauth").at("/details/callbackUrl").asText())
                .isEqualTo("http://localhost:3000/github/callback");
        assertThat(integration(json, "github_webhook").at("/details/webhookUrl").asText())
                .isEqualTo("http://localhost/api/v1/github/webhook");
    }

    @Test
    void databaseCheckReportsTheSchemaVersion() throws Exception {
        JsonNode r = objectMapper.readTree(call(admin, post("/api/v1/admin/integrations/database/check"), 200));
        assertThat(r.get("state").asText()).isEqualTo("OK");
        assertThat(r.at("/details/schemaVersion").asText()).matches("V\\d+");
        assertThat(r.at("/details/pendingMigrations").asText()).isEqualTo("0");
    }

    @Test
    void emailCheckAndTestEmailUseTheRealSmtpServer() throws Exception {
        JsonNode check = objectMapper.readTree(call(admin, post("/api/v1/admin/integrations/email/check"), 200));
        assertThat(check.get("state").asText()).isEqualTo("OK");

        JsonNode sent = objectMapper.readTree(call(admin, post("/api/v1/admin/integrations/email/test"), 200));
        assertThat(sent.get("state").asText()).isEqualTo("OK");

        // The message reached the SMTP server, addressed to the requesting admin only.
        String messages = HttpClient.newHttpClient().send(HttpRequest.newBuilder(URI.create(
                "http://" + mailpit.getHost() + ":" + mailpit.getMappedPort(8025) + "/api/v1/search?query=to:" + admin.getEmail()))
                .build(), HttpResponse.BodyHandlers.ofString()).body();
        JsonNode found = objectMapper.readTree(messages).get("messages");
        assertThat(found).hasSize(1);
        assertThat(found.get(0).get("Subject").asText()).isEqualTo("Orvix test email");
        assertThat(found.get(0).get("To")).hasSize(1);
    }

    @Test
    void gitHubCheckDistinguishesValidCredentials() throws Exception {
        JsonNode r = objectMapper.readTree(call(admin, post("/api/v1/admin/integrations/github_oauth/check"), 200));
        assertThat(r.get("state").asText()).isEqualTo("OK");
        assertThat(r.toString()).doesNotContain(GITHUB_SECRET);
    }

    @Test
    void checksThatDoNotExistAreRefused() throws Exception {
        call(admin, post("/api/v1/admin/integrations/nope/check"), 404);
        call(admin, post("/api/v1/admin/integrations/core_secrets/check"), 400);
    }

    @Test
    void aWebAppWithTheWrongSharedSecretIsDetected() throws Exception {
        mockMvc.perform(get("/api/v1/admin/integrations").header("Authorization", bearer(admin))
                .header("X-Orvix-BFF-Key", "not-the-secret").header("X-Orvix-Client-IP", "203.0.113.9"));
        JsonNode wrong = integration(call(admin, get("/api/v1/admin/integrations"), 200), "web_proxy");
        assertThat(wrong.get("state").asText()).isEqualTo("MISCONFIGURED");
        assertThat(wrong.get("summary").asText()).contains("different ORVIX_BFF_SHARED_SECRET");

        String json = mockMvc.perform(get("/api/v1/admin/integrations").header("Authorization", bearer(admin))
                        .header("X-Orvix-BFF-Key", BFF_SECRET).header("X-Orvix-Client-IP", "203.0.113.9"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertThat(integration(json, "web_proxy").get("state").asText()).isEqualTo("OK");
    }

    @Test
    void errorMonitoringSendsScrubbedEvents() throws Exception {
        JsonNode r = objectMapper.readTree(call(admin, post("/api/v1/admin/integrations/error_monitoring/check"), 200));
        assertThat(r.get("summary").asText()).startsWith("Sent test event");
        awaitEnvelope("Orvix integration check");

        // An ERROR log line reaches Sentry through the logback integration, with credentials removed.
        LoggerFactory.getLogger("it.scrub").error(
                "Unhandled exception on POST /api/v1/auth/verify-email/SECRETTOKEN123 for someone@example.com",
                new IllegalStateException("Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2lnbmF0dXJl rejected"));
        String envelope = awaitEnvelope("Unhandled exception on POST");
        assertThat(envelope).contains("/verify-email/[redacted]", "[email]")
                .doesNotContain("SECRETTOKEN123", "someone@example.com", "eyJhbGciOiJIUzI1NiJ9");
    }

    private String awaitEnvelope(String marker) throws InterruptedException {
        for (int i = 0; i < 100; i++) {
            Sentry.flush(200);
            for (String e : sentryEnvelopes) if (e.contains(marker)) return e;
            Thread.sleep(100);
        }
        throw new AssertionError("Sentry never received an event containing: " + marker);
    }
}

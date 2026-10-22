package com.orvix.api.billing;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.orvix.api.billing.entity.Payment;
import com.orvix.api.billing.entity.Subscription;
import com.orvix.api.billing.repository.PaymentRepository;
import com.orvix.api.billing.repository.SubscriptionRepository;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.incident.entity.IncidentScenario;
import com.orvix.api.incident.repository.IncidentScenarioRepository;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The Pro subscription end to end against a fake Paystack API (in-process HTTP server). */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class BillingIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    static final String SECRET = "sk_test_orvix_fake_paystack_secret";
    static final FakePaystack paystack = FakePaystack.start();

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("orvix.billing.provider", () -> "paystack");
        registry.add("orvix.billing.paystack.secret-key", () -> SECRET);
        registry.add("orvix.billing.paystack.base-url", paystack::url);
        registry.add("orvix.billing.paystack.plan-pro-ngn", () -> "PLN_pro_ngn");
        registry.add("orvix.billing.paystack.plan-pro-usd", () -> "PLN_pro_usd");
        registry.add("orvix.billing.paid-plans-start", () -> "2026-01-01T00:00:00Z");
    }

    @AfterAll
    static void stop() {
        paystack.server.stop(0);
    }

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired SubscriptionRepository subscriptionRepository;
    @Autowired PaymentRepository paymentRepository;
    @Autowired IncidentScenarioRepository scenarioRepository;
    @Autowired JwtService jwtService;

    private User engineer;

    @BeforeEach
    void setUp() {
        engineer = user(Role.ENGINEER);
    }

    private User user(Role role) {
        return userRepository.save(new User(UUID.randomUUID(), "billing-" + UUID.randomUUID() + "@orvix.test", "hash",
                "Bola", "Tester", true, role, LocalDateTime.now()));
    }

    private ResultActions as(User u, MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.header("Authorization", "Bearer " + jwtService.generateToken(u))
                .contentType(MediaType.APPLICATION_JSON));
    }

    private ResultActions webhook(String json, String signature) throws Exception {
        return mockMvc.perform(post("/api/v1/billing/paystack/webhook")
                .contentType(MediaType.APPLICATION_JSON).content(json)
                .header("x-paystack-signature", signature));
    }

    static String sign(String body) throws Exception {
        Mac mac = Mac.getInstance("HmacSHA512");
        mac.init(new SecretKeySpec(SECRET.getBytes(StandardCharsets.UTF_8), "HmacSHA512"));
        return HexFormat.of().formatHex(mac.doFinal(body.getBytes(StandardCharsets.UTF_8)));
    }

    private String checkout(User u, String currency) throws Exception {
        String body = as(u, post("/api/v1/billing/checkout").content("{\"currency\":\"" + currency + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.authorizationUrl").value("https://checkout.paystack.test/pay"))
                .andReturn().getResponse().getContentAsString();
        return objectMapper.readTree(body).get("reference").asText();
    }

    @Test
    void freeUntilPaidThenProFromTheBrowserReturnAndTheWebhookDoesNotExtendTwice() throws Exception {
        as(engineer, get("/api/v1/billing"))
                .andExpect(jsonPath("$.available").value(true))
                .andExpect(jsonPath("$.enforced").value(true))
                .andExpect(jsonPath("$.tier").value("FREE"))
                .andExpect(jsonPath("$.prices.NGN").value(1000000))
                .andExpect(jsonPath("$.prices.USD").value(1000));
        as(engineer, get("/api/v1/mentor/quota")).andExpect(jsonPath("$.limit").value(30));
        as(engineer, post("/api/v1/billing/checkout").content("{\"currency\":\"EUR\"}")).andExpect(status().isBadRequest());

        String reference = checkout(engineer, "NGN");
        JsonNode init = paystack.initializations.get(reference);
        assertEquals("PLN_pro_ngn", init.get("plan").asText());
        assertEquals("NGN", init.get("currency").asText());
        assertTrue(init.get("callback_url").asText().endsWith("/billing/return"));
        assertEquals(engineer.getId().toString(), init.get("metadata").get("user_id").asText());

        // Abandoned at Paystack: nothing changes.
        paystack.transactions.put(reference, paystack.transaction(reference, "abandoned", 1000000, "NGN", "PLN_pro_ngn", engineer));
        as(engineer, post("/api/v1/billing/verify").content("{\"reference\":\"" + reference + "\"}"))
                .andExpect(jsonPath("$.tier").value("FREE"));

        // Paid: the return page activates Pro at once.
        paystack.transactions.put(reference, paystack.transaction(reference, "success", 1000000, "NGN", "PLN_pro_ngn", engineer));
        as(engineer, post("/api/v1/billing/verify").content("{\"reference\":\"" + reference + "\"}"))
                .andExpect(jsonPath("$.tier").value("PRO"))
                .andExpect(jsonPath("$.subscription.provider").value("PAYSTACK"))
                .andExpect(jsonPath("$.payments[0].status").value("SUCCESS"));
        as(engineer, get("/api/v1/mentor/quota")).andExpect(jsonPath("$.limit").value(300));
        OffsetDateTime end = subscriptionRepository.findByUserId(engineer.getId()).orElseThrow().getCurrentPeriodEnd();
        assertTrue(end.isAfter(OffsetDateTime.now().plusDays(27)) && end.isBefore(OffsetDateTime.now().plusDays(32)));

        // The webhook for the same charge arrives later: valid, accepted, and the period is not extended again.
        String event = "{\"event\":\"charge.success\",\"data\":{\"reference\":\"" + reference + "\"}}";
        webhook(event, sign(event)).andExpect(status().isOk());
        webhook(event, sign(event)).andExpect(status().isOk());
        assertEquals(end, subscriptionRepository.findByUserId(engineer.getId()).orElseThrow().getCurrentPeriodEnd());

        // Paying again while Pro is active is refused.
        as(engineer, post("/api/v1/billing/checkout").content("{\"currency\":\"USD\"}")).andExpect(status().isConflict());
    }

    @Test
    void webhooksMustBeSignedWithTheSecretKey() throws Exception {
        String event = "{\"event\":\"charge.success\",\"data\":{\"reference\":\"forged\"}}";
        webhook(event, "00ff").andExpect(status().isUnauthorized());
        webhook(event, sign(event + " ")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/billing/paystack/webhook").contentType(MediaType.APPLICATION_JSON).content(event))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void subscriptionLifecycleFollowsPaystack() throws Exception {
        String reference = checkout(engineer, "USD");
        paystack.transactions.put(reference, paystack.transaction(reference, "success", 1000, "USD", "PLN_pro_usd", engineer));
        String charge = "{\"event\":\"charge.success\",\"data\":{\"reference\":\"" + reference + "\"}}";
        webhook(charge, sign(charge)).andExpect(status().isOk());

        // subscription.create: Paystack's next payment date becomes the end of the paid period.
        String customer = paystack.customerOf(engineer);
        OffsetDateTime next = OffsetDateTime.now(ZoneOffset.UTC).plusDays(30).truncatedTo(ChronoUnit.SECONDS);
        paystack.subscriptions.put("SUB_1", paystack.subscription("SUB_1", "active", customer, "PLN_pro_usd", "USD", next));
        String created = "{\"event\":\"subscription.create\",\"data\":{\"subscription_code\":\"SUB_1\",\"customer\":{\"customer_code\":\"" + customer + "\"}}}";
        webhook(created, sign(created)).andExpect(status().isOk());
        Subscription s = subscriptionRepository.findByUserId(engineer.getId()).orElseThrow();
        assertEquals("SUB_1", s.getSubscriptionCode());
        assertEquals(next.toInstant(), s.getCurrentPeriodEnd().toInstant());
        as(engineer, post("/api/v1/billing/manage-link"))
                .andExpect(jsonPath("$.url").value("https://paystack.test/manage/SUB_1"));

        // A renewal: a new charge with a new reference; the period moves to the next date.
        OffsetDateTime later = next.plusDays(30);
        paystack.subscriptions.put("SUB_1", paystack.subscription("SUB_1", "active", customer, "PLN_pro_usd", "USD", later));
        paystack.transactions.put("renewal_1", paystack.transaction("renewal_1", "success", 1000, "USD", "PLN_pro_usd", engineer));
        String renewal = "{\"event\":\"charge.success\",\"data\":{\"reference\":\"renewal_1\"}}";
        webhook(renewal, sign(renewal)).andExpect(status().isOk());
        assertEquals(later.toInstant(), subscriptionRepository.findByUserId(engineer.getId()).orElseThrow().getCurrentPeriodEnd().toInstant());
        assertEquals(Payment.Status.SUCCESS, paymentRepository.findByReference("renewal_1").orElseThrow().getStatus());

        // A failed renewal: past due, still Pro while Paystack retries.
        String failed = "{\"event\":\"invoice.payment_failed\",\"data\":{\"invoice_code\":\"INV_1\",\"subscription\":{\"subscription_code\":\"SUB_1\"}}}";
        webhook(failed, sign(failed)).andExpect(status().isOk());
        as(engineer, get("/api/v1/billing"))
                .andExpect(jsonPath("$.subscription.status").value("PAST_DUE"))
                .andExpect(jsonPath("$.tier").value("PRO"));

        // Cancelled: keeps Pro until the end of what was paid for.
        paystack.subscriptions.put("SUB_1", paystack.subscription("SUB_1", "cancelled", customer, "PLN_pro_usd", "USD", null));
        String disabled = "{\"event\":\"subscription.disable\",\"data\":{\"subscription_code\":\"SUB_1\",\"customer\":{\"customer_code\":\"" + customer + "\"}}}";
        webhook(disabled, sign(disabled)).andExpect(status().isOk());
        as(engineer, get("/api/v1/billing"))
                .andExpect(jsonPath("$.subscription.status").value("CANCELLED"))
                .andExpect(jsonPath("$.tier").value("PRO"));
    }

    @Test
    void freeAccountsStartNewWorkInOneCompanyOnly() throws Exception {
        IncidentScenario first = scenarioRepository.findAll().get(0);
        IncidentScenario other = scenarioRepository.findAll().stream()
                .filter(sc -> !sc.getCompanyId().equals(first.getCompanyId())).findFirst().orElseThrow();
        as(engineer, post("/api/v1/incidents/start/" + first.getId())).andExpect(status().isOk());
        as(engineer, post("/api/v1/incidents/start/" + other.getId()))
                .andExpect(status().isPaymentRequired())
                .andExpect(jsonPath("$.code").value("PLAN_REQUIRED"));
    }

    @Test
    void administratorsCanGrantAndRevokePro() throws Exception {
        User admin = user(Role.ADMIN);
        String until = OffsetDateTime.now().plusDays(90).toString();
        as(admin, post("/api/v1/admin/users/" + engineer.getId() + "/grant-pro")
                .content("{\"until\":\"" + until + "\",\"note\":\"Mentor programme scholarship\"}"))
                .andExpect(status().isNoContent());
        as(engineer, get("/api/v1/billing"))
                .andExpect(jsonPath("$.tier").value("PRO"))
                .andExpect(jsonPath("$.subscription.provider").value("COMP"));
        as(engineer, post("/api/v1/admin/users/" + engineer.getId() + "/grant-pro")
                .content("{\"until\":\"" + until + "\",\"note\":\"self\"}"))
                .andExpect(status().isForbidden());
        as(admin, get("/api/v1/admin/billing/subscriptions").param("size", "100"))
                .andExpect(status().isOk());
        as(admin, post("/api/v1/admin/users/" + engineer.getId() + "/revoke-pro")).andExpect(status().isNoContent());
        as(engineer, get("/api/v1/billing")).andExpect(jsonPath("$.tier").value("FREE"));
        as(admin, get("/api/v1/admin/audit").param("targetId", engineer.getId().toString()))
                .andExpect(jsonPath("$.items[0].event").value("Pro Grant Revoked"))
                .andExpect(jsonPath("$.items[1].event").value("Pro Granted"));
    }

    /** Just enough of the Paystack API for these tests. */
    static final class FakePaystack {
        final HttpServer server;
        final ObjectMapper mapper = new ObjectMapper();
        final Map<String, JsonNode> initializations = new ConcurrentHashMap<>();
        final Map<String, ObjectNode> transactions = new ConcurrentHashMap<>();
        final Map<String, ObjectNode> subscriptions = new ConcurrentHashMap<>();
        final Map<String, String> customers = new ConcurrentHashMap<>();
        final AtomicInteger ids = new AtomicInteger();

        private FakePaystack(HttpServer server) {
            this.server = server;
        }

        static FakePaystack start() {
            try {
                HttpServer server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
                FakePaystack fake = new FakePaystack(server);
                server.createContext("/", exchange -> {
                    String auth = exchange.getRequestHeaders().getFirst("Authorization");
                    String path = exchange.getRequestURI().getPath();
                    byte[] in = exchange.getRequestBody().readAllBytes();
                    ObjectNode reply = fake.mapper.createObjectNode().put("status", true).put("message", "ok");
                    int code = 200;
                    if (!("Bearer " + SECRET).equals(auth)) {
                        code = 401;
                        reply.put("status", false).put("message", "Invalid key");
                    } else if (path.equals("/customer")) {
                        JsonNode body = fake.mapper.readTree(in);
                        String c = fake.customers.computeIfAbsent(body.get("email").asText(), e -> "CUS_" + fake.ids.incrementAndGet());
                        reply.putObject("data").put("customer_code", c);
                    } else if (path.equals("/transaction/initialize")) {
                        JsonNode body = fake.mapper.readTree(in);
                        fake.initializations.put(body.get("reference").asText(), body);
                        reply.putObject("data").put("authorization_url", "https://checkout.paystack.test/pay")
                                .put("reference", body.get("reference").asText());
                    } else if (path.startsWith("/transaction/verify/")) {
                        ObjectNode t = fake.transactions.get(path.substring("/transaction/verify/".length()));
                        if (t == null) { code = 404; reply.put("status", false).put("message", "Transaction reference not found"); }
                        else reply.set("data", t);
                    } else if (path.endsWith("/manage/link")) {
                        String sub = path.split("/")[2];
                        reply.putObject("data").put("link", "https://paystack.test/manage/" + sub);
                    } else if (path.startsWith("/subscription/")) {
                        ObjectNode s = fake.subscriptions.get(path.substring("/subscription/".length()));
                        if (s == null) { code = 404; reply.put("status", false).put("message", "Subscription not found"); }
                        else reply.set("data", s);
                    } else if (path.equals("/plan")) {
                        reply.putArray("data");
                    } else {
                        code = 404;
                        reply.put("status", false).put("message", "Not found");
                    }
                    byte[] out = reply.toString().getBytes(StandardCharsets.UTF_8);
                    exchange.getResponseHeaders().add("Content-Type", "application/json");
                    exchange.sendResponseHeaders(code, out.length);
                    exchange.getResponseBody().write(out);
                    exchange.close();
                });
                server.start();
                return fake;
            } catch (IOException e) {
                throw new IllegalStateException(e);
            }
        }

        String url() {
            return "http://127.0.0.1:" + server.getAddress().getPort();
        }

        String customerOf(User u) {
            return customers.get(u.getEmail());
        }

        ObjectNode transaction(String reference, String status, long amount, String currency, String plan, User u) {
            ObjectNode t = mapper.createObjectNode()
                    .put("reference", reference).put("status", status).put("amount", amount).put("currency", currency)
                    .put("paid_at", OffsetDateTime.now(ZoneOffset.UTC).toString());
            t.putObject("customer").put("customer_code", customerOf(u)).put("email", u.getEmail());
            t.putObject("plan").put("plan_code", plan);
            t.putObject("metadata").put("user_id", u.getId().toString()).put("kind", "SUBSCRIPTION");
            return t;
        }

        ObjectNode subscription(String code, String status, String customer, String plan, String currency, OffsetDateTime next) {
            ObjectNode s = mapper.createObjectNode()
                    .put("subscription_code", code).put("status", status).put("email_token", "tok_" + code).put("amount", 1000);
            if (next != null) s.put("next_payment_date", next.toString()); else s.putNull("next_payment_date");
            s.putObject("plan").put("plan_code", plan).put("currency", currency);
            s.putObject("customer").put("customer_code", customer);
            return s;
        }
    }
}

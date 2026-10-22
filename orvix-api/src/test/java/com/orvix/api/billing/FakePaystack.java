package com.orvix.api.billing;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.orvix.api.identity.entity.User;
import com.sun.net.httpserver.HttpServer;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

/** Just enough of the Paystack API for these tests. */
final class FakePaystack {
    final HttpServer server;
    final ObjectMapper mapper = new ObjectMapper();
    final Map<String, JsonNode> initializations = new ConcurrentHashMap<>();
    final Map<String, ObjectNode> transactions = new ConcurrentHashMap<>();
    final Map<String, ObjectNode> subscriptions = new ConcurrentHashMap<>();
    final Map<String, String> customers = new ConcurrentHashMap<>();
    final AtomicInteger ids = new AtomicInteger();
    final java.util.List<String> refunds = new java.util.concurrent.CopyOnWriteArrayList<>();
    final java.util.List<JsonNode> subaccounts = new java.util.concurrent.CopyOnWriteArrayList<>();

    private FakePaystack(HttpServer server) {
        this.server = server;
    }

    static FakePaystack start(String SECRET) {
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
                } else if (path.equals("/bank")) {
                    var banks = reply.putArray("data");
                    banks.addObject().put("name", "Guaranty Trust Bank").put("code", "058").put("active", true);
                    banks.addObject().put("name", "Access Bank").put("code", "044").put("active", true);
                } else if (path.equals("/bank/resolve")) {
                    reply.putObject("data").put("account_name", "BOLA ADEYEMI").put("account_number", "0123456789");
                } else if (path.equals("/subaccount")) {
                    JsonNode body = fake.mapper.readTree(in);
                    fake.subaccounts.add(body);
                    reply.putObject("data").put("subaccount_code", "ACCT_" + fake.ids.incrementAndGet())
                            .put("settlement_bank", "Guaranty Trust Bank");
                } else if (path.equals("/refund")) {
                    JsonNode body = fake.mapper.readTree(in);
                    fake.refunds.add(body.get("transaction").asText());
                    reply.putObject("data").put("status", "pending");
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

    ObjectNode sessionTransaction(String reference, String status, long amount, User engineer, String sessionId) {
        ObjectNode t = mapper.createObjectNode()
                .put("reference", reference).put("status", status).put("amount", amount).put("currency", "NGN")
                .put("paid_at", OffsetDateTime.now(ZoneOffset.UTC).toString());
        t.putObject("customer").put("email", engineer.getEmail());
        t.putNull("plan");
        t.putObject("metadata").put("kind", "SESSION").put("session_id", sessionId).put("user_id", engineer.getId().toString());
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

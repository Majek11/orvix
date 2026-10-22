package com.orvix.api.billing.paystack;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

import java.io.IOException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.Map;

/** Paystack over HTTPS with the secret key (JDK HttpClient, bounded timeouts, no retries of charges). */
public class HttpPaystackClient implements PaystackClient {

    private static final Duration TIMEOUT = Duration.ofSeconds(15);

    private final String baseUrl;
    private final String secretKey;
    private final ObjectMapper mapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(TIMEOUT).build();

    public HttpPaystackClient(String baseUrl, String secretKey, ObjectMapper mapper) {
        this.baseUrl = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        this.secretKey = secretKey;
        this.mapper = mapper;
    }

    @Override
    public String createCustomer(String email, String firstName, String lastName, Map<String, Object> metadata) {
        ObjectNode body = mapper.createObjectNode().put("email", email);
        if (firstName != null) body.put("first_name", firstName);
        if (lastName != null) body.put("last_name", lastName);
        body.set("metadata", mapper.valueToTree(metadata));
        return call("POST", "/customer", body).path("customer_code").asText();
    }

    @Override
    public Checkout initializeTransaction(InitializeRequest r) {
        ObjectNode body = mapper.createObjectNode()
                .put("email", r.email())
                .put("amount", r.amountMinor())
                .put("currency", r.currency())
                .put("reference", r.reference())
                .put("callback_url", r.callbackUrl());
        if (r.planCode() != null) body.put("plan", r.planCode());
        if (r.subaccount() != null) {
            body.put("subaccount", r.subaccount());
            // A flat amount for Orvix rather than percentage_charge, whose direction Paystack's docs disagree on.
            if (r.transactionChargeMinor() != null) body.put("transaction_charge", r.transactionChargeMinor());
        }
        body.set("metadata", mapper.valueToTree(r.metadata()));
        JsonNode data = call("POST", "/transaction/initialize", body);
        return new Checkout(data.path("authorization_url").asText(), data.path("reference").asText());
    }

    @Override
    public TransactionInfo verifyTransaction(String reference) {
        JsonNode d = call("GET", "/transaction/verify/" + enc(reference), null);
        return new TransactionInfo(d.path("reference").asText(), d.path("status").asText(), d.path("amount").asLong(),
                d.path("currency").asText(), text(d.path("customer").path("customer_code")),
                planCode(d.path("plan")), time(d.path("paid_at")), metadata(d.path("metadata")));
    }

    @Override
    public SubscriptionInfo fetchSubscription(String subscriptionCode) {
        JsonNode d = call("GET", "/subscription/" + enc(subscriptionCode), null);
        return new SubscriptionInfo(d.path("subscription_code").asText(), d.path("status").asText(),
                text(d.path("email_token")), planCode(d.path("plan")), text(d.path("customer").path("customer_code")),
                d.path("amount").asLong(), text(d.path("plan").path("currency")), time(d.path("next_payment_date")));
    }

    @Override
    public String subscriptionManageLink(String subscriptionCode) {
        return call("GET", "/subscription/" + enc(subscriptionCode) + "/manage/link", null).path("link").asText();
    }

    @Override
    public java.util.List<Bank> listBanks(String currency) {
        JsonNode data = call("GET", "/bank?country=nigeria&currency=" + enc(currency) + "&perPage=100", null);
        java.util.List<Bank> banks = new java.util.ArrayList<>();
        for (JsonNode b : data) {
            if (b.path("active").asBoolean(true) && !b.path("is_deleted").asBoolean(false)) {
                banks.add(new Bank(b.path("name").asText(), b.path("code").asText()));
            }
        }
        return banks;
    }

    @Override
    public String resolveAccountName(String accountNumber, String bankCode) {
        return call("GET", "/bank/resolve?account_number=" + enc(accountNumber) + "&bank_code=" + enc(bankCode), null)
                .path("account_name").asText();
    }

    @Override
    public Subaccount createSubaccount(String businessName, String bankCode, String accountNumber) {
        ObjectNode body = mapper.createObjectNode()
                .put("business_name", businessName)
                .put("bank_code", bankCode)
                .put("account_number", accountNumber)
                // Unused: every split charge carries an explicit transaction_charge for Orvix.
                .put("percentage_charge", 0);
        JsonNode d = call("POST", "/subaccount", body);
        return new Subaccount(d.path("subaccount_code").asText(), d.path("settlement_bank").asText());
    }

    @Override
    public String refund(String reference) {
        JsonNode d = call("POST", "/refund", mapper.createObjectNode().put("transaction", reference));
        return d.path("status").asText("pending");
    }

    @Override
    public void checkConnection() {
        call("GET", "/plan?perPage=1", null);
    }

    private JsonNode call(String method, String path, JsonNode body) {
        HttpRequest.Builder req = HttpRequest.newBuilder(URI.create(baseUrl + path))
                .timeout(TIMEOUT)
                .header("Authorization", "Bearer " + secretKey)
                .header("Accept", "application/json");
        if (body != null) {
            req.header("Content-Type", "application/json")
                    .method(method, HttpRequest.BodyPublishers.ofString(body.toString()));
        } else {
            req.method(method, HttpRequest.BodyPublishers.noBody());
        }
        HttpResponse<String> response;
        try {
            response = http.send(req.build(), HttpResponse.BodyHandlers.ofString());
        } catch (IOException e) {
            throw new PaystackException("Could not reach Paystack.", e);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new PaystackException("Interrupted while calling Paystack.", e);
        }
        JsonNode json;
        try {
            json = mapper.readTree(response.body());
        } catch (IOException e) {
            throw new PaystackException("Paystack answered HTTP " + response.statusCode() + " with an unreadable body.", response.statusCode());
        }
        if (response.statusCode() / 100 != 2 || !json.path("status").asBoolean(false)) {
            // Paystack's message describes the problem (e.g. "Invalid key"); it never echoes the secret.
            throw new PaystackException("Paystack: " + json.path("message").asText("HTTP " + response.statusCode()),
                    response.statusCode());
        }
        return json.path("data");
    }

    private JsonNode metadata(JsonNode node) {
        // Paystack may return metadata as an object or as a JSON string.
        if (node.isTextual()) {
            try {
                return mapper.readTree(node.asText());
            } catch (IOException e) {
                return mapper.createObjectNode();
            }
        }
        return node.isObject() ? node : mapper.createObjectNode();
    }

    private static String planCode(JsonNode plan) {
        if (plan.isObject()) return text(plan.path("plan_code"));
        return plan.isTextual() && !plan.asText().isBlank() ? plan.asText() : null;
    }

    private static String text(JsonNode node) {
        return node.isMissingNode() || node.isNull() || node.asText().isBlank() ? null : node.asText();
    }

    private static OffsetDateTime time(JsonNode node) {
        String t = text(node);
        return t == null ? null : OffsetDateTime.parse(t);
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }
}

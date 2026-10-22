package com.orvix.api.billing.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.billing.paystack.PaystackClient;
import com.orvix.api.github.entity.ProcessedWebhook;
import com.orvix.api.github.repository.ProcessedWebhookRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;

import java.io.IOException;
import java.util.UUID;

/**
 * Applies verified Paystack events. Each event is processed once (processed_webhooks, keyed by
 * event and transaction/invoice/subscription); a failure throws, so Paystack retries it.
 */
@Service
public class PaystackWebhookService {

    private static final Logger log = LoggerFactory.getLogger(PaystackWebhookService.class);

    private final ObjectMapper mapper;
    private final PaystackClient paystack;
    private final SubscriptionService subscriptions;
    private final SessionPaymentService sessionPayments;
    private final ProcessedWebhookRepository processed;

    public PaystackWebhookService(ObjectMapper mapper, PaystackClient paystack, SubscriptionService subscriptions,
                                  SessionPaymentService sessionPayments, ProcessedWebhookRepository processed) {
        this.sessionPayments = sessionPayments;
        this.mapper = mapper;
        this.paystack = paystack;
        this.subscriptions = subscriptions;
        this.processed = processed;
    }

    public void handle(byte[] rawBody) {
        JsonNode event;
        try {
            event = mapper.readTree(rawBody);
        } catch (IOException e) {
            throw new IllegalArgumentException("Webhook body is not JSON.");
        }
        String type = event.path("event").asText("");
        JsonNode data = event.path("data");
        String key = "paystack:" + type + ":" + firstText(data, "reference", "invoice_code", "subscription_code", "id");
        if (processed.existsByDeliveryId(key)) {
            log.debug("[Billing] Duplicate Paystack event {} ignored", key);
            return;
        }

        switch (type) {
            case "charge.success" -> {
                // Re-read the transaction from Paystack: the event only tells us which one to look at.
                String reference = data.path("reference").asText();
                PaystackClient.TransactionInfo t = paystack.verifyTransaction(reference);
                if ("SESSION".equals(t.metadata().path("kind").asText())) sessionPayments.applyCharge(t);
                else subscriptions.applyCharge(t);
            }
            case "subscription.create", "subscription.not_renew", "subscription.disable" ->
                    subscriptions.refreshSubscription(data.path("subscription_code").asText(),
                            text(data.path("customer").path("customer_code")));
            case "invoice.update" -> {
                String code = text(data.path("subscription").path("subscription_code"));
                if (code != null) subscriptions.refreshSubscription(code, text(data.path("customer").path("customer_code")));
            }
            case "invoice.payment_failed" -> {
                String code = text(data.path("subscription").path("subscription_code"));
                if (code != null) subscriptions.markPastDue(code);
            }
            default -> log.debug("[Billing] Paystack event {} not used", type);
        }

        try {
            processed.save(new ProcessedWebhook(UUID.randomUUID(), key, type));
        } catch (DataIntegrityViolationException e) {
            // Processed concurrently by a duplicate delivery; the handlers are idempotent.
        }
    }

    private static String firstText(JsonNode node, String... fields) {
        for (String f : fields) {
            String v = text(node.path(f));
            if (v != null) return v;
        }
        return "none";
    }

    private static String text(JsonNode n) {
        return n.isMissingNode() || n.isNull() || n.asText().isBlank() ? null : n.asText();
    }
}

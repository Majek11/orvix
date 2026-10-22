package com.orvix.api.billing.paystack;

import com.fasterxml.jackson.databind.JsonNode;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * The Paystack REST API calls Orvix makes. Amounts are in the currency's minor unit (kobo, cents).
 * Every method throws {@link PaystackException} when Paystack refuses or cannot be reached.
 */
public interface PaystackClient {

    /** Creates (or returns the existing) customer for this email; returns its customer_code. */
    String createCustomer(String email, String firstName, String lastName, Map<String, Object> metadata);

    /**
     * Starts a checkout. With {@code planCode} Paystack charges the plan's amount and creates a
     * subscription after the first payment.
     */
    Checkout initializeTransaction(InitializeRequest request);

    TransactionInfo verifyTransaction(String reference);

    SubscriptionInfo fetchSubscription(String subscriptionCode);

    /** A hosted page where the customer updates their card or cancels the subscription. */
    String subscriptionManageLink(String subscriptionCode);

    /** Read-only credentials check: lists one plan. */
    void checkConnection();

    record InitializeRequest(String email, long amountMinor, String currency, String planCode, String reference,
                             String callbackUrl, Map<String, Object> metadata) {}

    record Checkout(String authorizationUrl, String reference) {}

    /** @param status Paystack's transaction status: success, failed, abandoned, ... */
    record TransactionInfo(String reference, String status, long amountMinor, String currency, String customerCode,
                           String planCode, OffsetDateTime paidAt, JsonNode metadata) {
        public boolean succeeded() {
            return "success".equals(status);
        }
    }

    /** @param status Paystack's subscription status: active, non-renewing, attention, completed, cancelled */
    record SubscriptionInfo(String subscriptionCode, String status, String emailToken, String planCode, String customerCode,
                            long amountMinor, String currency, OffsetDateTime nextPaymentDate) {}
}

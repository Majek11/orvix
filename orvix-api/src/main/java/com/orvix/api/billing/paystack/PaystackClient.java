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

    /** Nigerian banks that accept settlements, for the mentor payout form. */
    java.util.List<Bank> listBanks(String currency);

    /** The account holder's name as the bank reports it (also proves the number is valid). */
    String resolveAccountName(String accountNumber, String bankCode);

    /** Creates a payout subaccount; returns {code, bank name}. */
    Subaccount createSubaccount(String businessName, String bankCode, String accountNumber);

    /** Refunds a transaction in full; returns Paystack's refund status (pending, processed, ...). */
    String refund(String reference);

    /** Read-only credentials check: lists one plan. */
    void checkConnection();

    /**
     * @param subaccount            payout subaccount code for split payments, or null
     * @param transactionChargeMinor the main account's flat share when {@code subaccount} is set
     */
    record InitializeRequest(String email, long amountMinor, String currency, String planCode, String reference,
                             String callbackUrl, Map<String, Object> metadata, String subaccount,
                             Long transactionChargeMinor) {
        public InitializeRequest(String email, long amountMinor, String currency, String planCode, String reference,
                                 String callbackUrl, Map<String, Object> metadata) {
            this(email, amountMinor, currency, planCode, reference, callbackUrl, metadata, null, null);
        }
    }

    record Bank(String name, String code) {}

    record Subaccount(String code, String bankName) {}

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

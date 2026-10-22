package com.orvix.api.billing.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;
import java.util.Map;

/**
 * Billing configuration. Billing is <em>available</em> once Paystack is configured, and the paywall is
 * <em>enforced</em> only from {@code orvix.billing.paid-plans-start} (the date the Terms' advance notice
 * runs out). Until then everyone keeps unrestricted access, and the web app announces the date.
 */
@Component
public class BillingSettings {

    public static final String PRO = "PRO";

    private final String provider;
    private final String secretKey;
    private final OffsetDateTime paidPlansStart;
    private final Map<String, String> proPlanCodes;
    private final Map<String, Long> proPriceMinor;
    private final int freeMentorReplies;
    private final int proMentorReplies;
    private final int unrestrictedMentorReplies;
    private final int sessionCommissionPercent;

    public BillingSettings(@Value("${orvix.billing.provider:none}") String provider,
                           @Value("${orvix.billing.paystack.secret-key:}") String secretKey,
                           @Value("${orvix.billing.paid-plans-start:}") String paidPlansStart,
                           @Value("${orvix.billing.paystack.plan-pro-ngn:}") String planNgn,
                           @Value("${orvix.billing.paystack.plan-pro-usd:}") String planUsd,
                           @Value("${orvix.billing.pro-price-ngn-minor:1000000}") long priceNgn,
                           @Value("${orvix.billing.pro-price-usd-minor:1000}") long priceUsd,
                           @Value("${orvix.billing.free.mentor-replies:30}") int freeMentorReplies,
                           @Value("${orvix.billing.pro.mentor-replies:300}") int proMentorReplies,
                           @Value("${orvix.mentor.monthly-limit:150}") int unrestrictedMentorReplies,
                           @Value("${orvix.billing.session-commission-percent:20}") int sessionCommissionPercent) {
        this.provider = provider;
        this.secretKey = secretKey;
        this.paidPlansStart = paidPlansStart == null || paidPlansStart.isBlank() ? null : OffsetDateTime.parse(paidPlansStart);
        this.proPlanCodes = new java.util.LinkedHashMap<>();
        if (planNgn != null && !planNgn.isBlank()) proPlanCodes.put("NGN", planNgn);
        if (planUsd != null && !planUsd.isBlank()) proPlanCodes.put("USD", planUsd);
        this.proPriceMinor = Map.of("NGN", priceNgn, "USD", priceUsd);
        this.freeMentorReplies = freeMentorReplies;
        this.proMentorReplies = proMentorReplies;
        this.unrestrictedMentorReplies = unrestrictedMentorReplies;
        this.sessionCommissionPercent = sessionCommissionPercent;
    }

    /** Paystack is configured, so people can subscribe. */
    public boolean available() {
        return "paystack".equals(provider) && secretKey != null && !secretKey.isBlank() && !proPlanCodes.isEmpty();
    }

    /** Paystack can take payments (paid mentor sessions need only this, not the Pro plans). */
    public boolean paymentsConfigured() {
        return "paystack".equals(provider) && secretKey != null && !secretKey.isBlank();
    }

    /** Orvix's share of a paid mentor session, in percent. */
    public int sessionCommissionPercent() { return sessionCommissionPercent; }

    /** Free-tier limits apply now. */
    public boolean enforced(OffsetDateTime now) {
        return available() && paidPlansStart != null && !now.isBefore(paidPlansStart);
    }

    public OffsetDateTime paidPlansStart() { return paidPlansStart; }
    public String provider() { return provider; }
    public String secretKey() { return secretKey; }
    public Map<String, String> proPlanCodes() { return proPlanCodes; }
    public Map<String, Long> proPriceMinor() { return proPriceMinor; }
    public int freeMentorReplies() { return freeMentorReplies; }
    public int proMentorReplies() { return proMentorReplies; }
    public int unrestrictedMentorReplies() { return unrestrictedMentorReplies; }
}

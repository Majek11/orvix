package com.orvix.api.billing.dto;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class BillingDtos {

    private BillingDtos() {
    }

    /**
     * @param available        people can subscribe (Paystack is configured)
     * @param paidPlansStart   when Free-tier limits begin; null if no date is set
     * @param tier             UNRESTRICTED (limits not enforced yet), FREE or PRO
     * @param prices           Pro price per month in minor units, by currency (only currencies on sale)
     */
    public record BillingStatus(boolean available, OffsetDateTime paidPlansStart, boolean enforced, String tier,
                                SubscriptionView subscription, Map<String, Long> prices,
                                int freeMentorReplies, int proMentorReplies, List<PaymentView> payments) {}

    public record SubscriptionView(String provider, String status, OffsetDateTime currentPeriodEnd, String currency,
                                   Long amountMinor, boolean canManage) {}

    public record PaymentView(UUID id, String kind, String status, long amountMinor, String currency,
                              String description, OffsetDateTime paidAt, OffsetDateTime createdAt) {}

    public record CheckoutRequest(String currency) {}

    public record CheckoutResponse(String authorizationUrl, String reference) {}

    public record VerifyRequest(String reference) {}

    public record LinkResponse(String url) {}

    public record AdminSubscriptionRow(UUID userId, String email, String provider, String status,
                                       OffsetDateTime currentPeriodEnd, String currency, Long amountMinor,
                                       String note, OffsetDateTime updatedAt) {}

    public record AdminPaymentRow(UUID id, UUID userId, String email, String kind, String status, long amountMinor,
                                  String currency, String reference, String description, OffsetDateTime paidAt,
                                  OffsetDateTime createdAt) {}

    public record GrantRequest(OffsetDateTime until, String note) {}

    /** @param account null until the mentor has set up payouts */
    public record PayoutStatus(boolean enabled, int mentorSharePercent,
                               com.orvix.api.billing.service.SessionPaymentService.PayoutView account) {}

    public record PayoutRequest(String bankCode, String accountNumber) {}

    public record SessionPaymentResult(UUID sessionId, String status, String paymentStatus) {}
}

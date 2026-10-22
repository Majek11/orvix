package com.orvix.api.billing.controller;

import com.orvix.api.billing.dto.BillingDtos.*;
import com.orvix.api.billing.service.PaystackWebhookService;
import com.orvix.api.billing.service.PaystackWebhookVerifier;
import com.orvix.api.billing.service.SubscriptionService;
import com.orvix.api.common.PageResponse;
import com.orvix.api.ops.IntegrationSignals;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
public class BillingController {

    private static final Logger log = LoggerFactory.getLogger(BillingController.class);

    private final SubscriptionService subscriptions;
    private final com.orvix.api.billing.service.SessionPaymentService sessionPayments;
    private final com.orvix.api.billing.service.BillingSettings settings;
    private final PaystackWebhookVerifier verifier;
    private final PaystackWebhookService webhooks;
    private final IntegrationSignals signals;

    public BillingController(SubscriptionService subscriptions, PaystackWebhookVerifier verifier,
                             PaystackWebhookService webhooks, IntegrationSignals signals,
                             com.orvix.api.billing.service.SessionPaymentService sessionPayments,
                             com.orvix.api.billing.service.BillingSettings settings) {
        this.subscriptions = subscriptions;
        this.sessionPayments = sessionPayments;
        this.settings = settings;
        this.verifier = verifier;
        this.webhooks = webhooks;
        this.signals = signals;
    }

    @GetMapping("/api/v1/billing")
    public BillingStatus status(@AuthenticationPrincipal String userId) {
        return subscriptions.status(UUID.fromString(userId));
    }

    @PostMapping("/api/v1/billing/checkout")
    public CheckoutResponse checkout(@AuthenticationPrincipal String userId, @RequestBody CheckoutRequest request) {
        return subscriptions.checkout(UUID.fromString(userId), request.currency());
    }

    @PostMapping("/api/v1/billing/verify")
    public BillingStatus verify(@AuthenticationPrincipal String userId, @RequestBody VerifyRequest request) {
        return subscriptions.verify(UUID.fromString(userId), request.reference());
    }

    @PostMapping("/api/v1/billing/manage-link")
    public LinkResponse manageLink(@AuthenticationPrincipal String userId) {
        return subscriptions.manageLink(UUID.fromString(userId));
    }

    // ── Paid mentor sessions ────────────────────────────────────────────────────

    @GetMapping("/api/v1/billing/banks")
    public java.util.List<com.orvix.api.billing.paystack.PaystackClient.Bank> banks() {
        return sessionPayments.banks();
    }

    @GetMapping("/api/v1/billing/payout")
    public PayoutStatus payout(@AuthenticationPrincipal String userId) {
        return new PayoutStatus(sessionPayments.paymentsEnabled(), 100 - settings.sessionCommissionPercent(),
                sessionPayments.payout(UUID.fromString(userId)));
    }

    @PutMapping("/api/v1/billing/payout")
    public PayoutStatus setupPayout(@AuthenticationPrincipal String userId, @RequestBody PayoutRequest request) {
        sessionPayments.setupPayout(UUID.fromString(userId), request.bankCode(), request.accountNumber());
        return payout(userId);
    }

    @PostMapping("/api/v1/billing/session-payments/verify")
    public SessionPaymentResult verifySessionPayment(@AuthenticationPrincipal String userId, @RequestBody VerifyRequest request) {
        var s = sessionPayments.verify(UUID.fromString(userId), request.reference());
        return new SessionPaymentResult(s.getId(), s.getStatus().name(), s.getPaymentStatus().name());
    }

    /** Paystack events. Public; authenticated by the HMAC-SHA512 signature over the raw body. */
    @PostMapping("/api/v1/billing/paystack/webhook")
    public ResponseEntity<Void> webhook(@RequestBody byte[] body,
                                        @RequestHeader(value = "x-paystack-signature", required = false) String signature) {
        if (!verifier.verify(body, signature)) {
            if (signature != null) signals.rejected(IntegrationSignals.Source.PAYSTACK_WEBHOOK);
            log.warn("[Billing] Rejected a Paystack webhook with a missing or invalid signature");
            return ResponseEntity.status(401).build();
        }
        signals.accepted(IntegrationSignals.Source.PAYSTACK_WEBHOOK);
        webhooks.handle(body);
        return ResponseEntity.ok().build();
    }

    // ── Admin console: billing ──────────────────────────────────────────────────

    @GetMapping("/api/v1/admin/billing/subscriptions")
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<AdminSubscriptionRow> adminSubscriptions(@AuthenticationPrincipal String adminId,
                                                                 @RequestParam(defaultValue = "0") int page,
                                                                 @RequestParam(defaultValue = "25") int size) {
        return subscriptions.adminSubscriptions(UUID.fromString(adminId), page, size);
    }

    @GetMapping("/api/v1/admin/billing/payments")
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<AdminPaymentRow> adminPayments(@AuthenticationPrincipal String adminId,
                                                       @RequestParam(defaultValue = "0") int page,
                                                       @RequestParam(defaultValue = "25") int size) {
        return subscriptions.adminPayments(UUID.fromString(adminId), page, size);
    }

    @PostMapping("/api/v1/admin/users/{userId}/grant-pro")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> grant(@AuthenticationPrincipal String adminId, @PathVariable UUID userId,
                                      @RequestBody GrantRequest request) {
        subscriptions.grant(UUID.fromString(adminId), userId, request.until(), request.note());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/api/v1/admin/users/{userId}/revoke-pro")
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<Void> revoke(@AuthenticationPrincipal String adminId, @PathVariable UUID userId) {
        subscriptions.revokeGrant(UUID.fromString(adminId), userId);
        return ResponseEntity.noContent().build();
    }
}

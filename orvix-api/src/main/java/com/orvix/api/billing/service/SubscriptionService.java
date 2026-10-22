package com.orvix.api.billing.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.orvix.api.admin.AdminAccess;
import com.orvix.api.audit.service.AuditService;
import com.orvix.api.billing.dto.BillingDtos.*;
import com.orvix.api.billing.entity.BillingCustomer;
import com.orvix.api.billing.entity.Payment;
import com.orvix.api.billing.entity.Subscription;
import com.orvix.api.billing.paystack.PaystackClient;
import com.orvix.api.billing.paystack.PaystackClient.SubscriptionInfo;
import com.orvix.api.billing.paystack.PaystackClient.TransactionInfo;
import com.orvix.api.billing.paystack.PaystackException;
import com.orvix.api.billing.repository.BillingCustomerRepository;
import com.orvix.api.billing.repository.PaymentRepository;
import com.orvix.api.billing.repository.SubscriptionRepository;
import com.orvix.api.common.PageResponse;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * The Pro subscription on Paystack: checkout, activation (from the browser's return and from
 * webhooks, whichever arrives first), card management, and administrator grants.
 *
 * <p>Paystack calls are made outside database transactions. A payment extends the plan only once,
 * however many times its success is reported (see PaymentRepository#markSucceeded).
 */
@Service
public class SubscriptionService {

    private static final Logger log = LoggerFactory.getLogger(SubscriptionService.class);
    private static final String PROVIDER = "PAYSTACK";

    private final BillingSettings settings;
    private final EntitlementService entitlements;
    private final PaystackClient paystack;
    private final BillingCustomerRepository customerRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final PaymentRepository paymentRepository;
    private final UserRepository userRepository;
    private final AdminAccess adminAccess;
    private final AuditService auditService;
    private final TransactionTemplate tx;
    private final String frontendUrl;

    public SubscriptionService(BillingSettings settings, EntitlementService entitlements, PaystackClient paystack,
                               BillingCustomerRepository customerRepository, SubscriptionRepository subscriptionRepository,
                               PaymentRepository paymentRepository, UserRepository userRepository, AdminAccess adminAccess,
                               AuditService auditService, PlatformTransactionManager transactionManager,
                               @Value("${app.frontend-url:http://localhost:3000}") String frontendUrl) {
        this.settings = settings;
        this.entitlements = entitlements;
        this.paystack = paystack;
        this.customerRepository = customerRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.paymentRepository = paymentRepository;
        this.userRepository = userRepository;
        this.adminAccess = adminAccess;
        this.auditService = auditService;
        this.tx = new TransactionTemplate(transactionManager);
        this.frontendUrl = frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
    }

    // ── Engineer ────────────────────────────────────────────────────────────────

    public BillingStatus status(UUID userId) {
        Subscription s = subscriptionRepository.findByUserId(userId).orElse(null);
        Map<String, Long> prices = new LinkedHashMap<>();
        settings.proPlanCodes().keySet().forEach(c -> prices.put(c, settings.proPriceMinor().get(c)));
        List<PaymentView> payments = paymentRepository.findTop20ByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(p -> p.getStatus() != Payment.Status.PENDING)
                .map(SubscriptionService::view)
                .toList();
        return new BillingStatus(settings.available(), settings.paidPlansStart(), settings.enforced(OffsetDateTime.now()),
                entitlements.tier(userId).name(),
                s == null ? null : new SubscriptionView(s.getProvider().name(), s.getStatus().name(), s.getCurrentPeriodEnd(),
                        s.getCurrency(), s.getAmountMinor(),
                        s.getProvider() == Subscription.Provider.PAYSTACK && s.getSubscriptionCode() != null),
                prices, settings.freeMentorReplies(), settings.proMentorReplies(), payments);
    }

    /** Starts a Paystack checkout for Pro in the chosen currency; returns the page to send the browser to. */
    public CheckoutResponse checkout(UUID userId, String currency) {
        if (!settings.available()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Payments aren't set up yet.");
        }
        String cur = currency == null ? "" : currency.trim().toUpperCase();
        String planCode = settings.proPlanCodes().get(cur);
        if (planCode == null) throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Pro isn't sold in that currency.");
        Subscription existing = subscriptionRepository.findByUserId(userId).orElse(null);
        if (existing != null && existing.getProvider() == Subscription.Provider.PAYSTACK && existing.isPro(OffsetDateTime.now())
                && existing.getStatus() != Subscription.Status.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already have Pro.");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));

        String reference = "orvix_sub_" + UUID.randomUUID().toString().replace("-", "");
        long amount = settings.proPriceMinor().get(cur);
        paymentRepository.save(new Payment(userId, Payment.Kind.SUBSCRIPTION, PROVIDER, reference, Payment.Status.PENDING,
                amount, cur, "Orvix Pro, monthly"));
        try {
            customerCode(user);
            Map<String, Object> metadata = Map.of("user_id", userId.toString(), "kind", "SUBSCRIPTION");
            PaystackClient.Checkout checkout = paystack.initializeTransaction(new PaystackClient.InitializeRequest(
                    user.getEmail(), amount, cur, planCode, reference, frontendUrl + "/billing/return", metadata));
            return new CheckoutResponse(checkout.authorizationUrl(), reference);
        } catch (PaystackException e) {
            log.warn("[Billing] Checkout for user [{}] failed: {}", userId, e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Couldn't start the payment. Try again in a moment.");
        }
    }

    /** Called when the browser comes back from Paystack; activates Pro without waiting for the webhook. */
    public BillingStatus verify(UUID userId, String reference) {
        Payment payment = reference == null ? null : paymentRepository.findByReference(reference).orElse(null);
        if (payment == null || !userId.equals(payment.getUserId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found.");
        }
        try {
            applyCharge(paystack.verifyTransaction(reference));
        } catch (PaystackException e) {
            log.warn("[Billing] Verifying {} failed: {}", reference, e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Couldn't confirm the payment with Paystack yet. Refresh in a moment.");
        }
        return status(userId);
    }

    public LinkResponse manageLink(UUID userId) {
        Subscription s = subscriptionRepository.findByUserId(userId)
                .filter(x -> x.getProvider() == Subscription.Provider.PAYSTACK && x.getSubscriptionCode() != null)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "You don't have a paid subscription."));
        try {
            return new LinkResponse(paystack.subscriptionManageLink(s.getSubscriptionCode()));
        } catch (PaystackException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Couldn't open subscription management. Try again in a moment.");
        }
    }

    // ── Paystack events ────────────────────────────────────────────────────────

    /** A successful (or failed) charge, from a webhook or a verification. Idempotent. */
    public void applyCharge(TransactionInfo t) {
        if (t.planCode() == null && !"SUBSCRIPTION".equals(t.metadata().path("kind").asText())) {
            return; // Not a subscription charge (session payments are handled elsewhere).
        }
        UUID userId = resolveUser(t.metadata(), t.customerCode(), t.reference());
        if (userId == null) {
            log.warn("[Billing] Charge {} matches no Orvix user; ignored", t.reference());
            return;
        }
        if (!t.succeeded()) {
            tx.executeWithoutResult(st -> paymentRepository.findByReference(t.reference())
                    .filter(p -> p.getStatus() == Payment.Status.PENDING && ("failed".equals(t.status()) || "abandoned".equals(t.status())))
                    .ifPresent(p -> {
                        p.setStatus(Payment.Status.FAILED);
                        paymentRepository.save(p);
                    }));
            return;
        }
        OffsetDateTime paidAt = t.paidAt() != null ? t.paidAt() : OffsetDateTime.now();
        Boolean firstTime = tx.execute(st -> {
            if (paymentRepository.findByReference(t.reference()).isEmpty()) {
                // A renewal: Paystack charged the card with a new reference.
                paymentRepository.save(new Payment(userId, Payment.Kind.SUBSCRIPTION, PROVIDER, t.reference(),
                        Payment.Status.PENDING, t.amountMinor(), t.currency(), "Orvix Pro, monthly"));
            }
            return paymentRepository.markSucceeded(t.reference(), paidAt, t.amountMinor(), t.currency()) == 1;
        });
        if (!Boolean.TRUE.equals(firstTime)) return;

        Subscription current = subscriptionRepository.findByUserId(userId).orElse(null);
        SubscriptionInfo info = null;
        if (current != null && current.getSubscriptionCode() != null) {
            info = fetch(current.getSubscriptionCode());
        }
        SubscriptionInfo known = info;
        tx.executeWithoutResult(st -> {
            Subscription s = subscriptionRepository.findByUserId(userId)
                    .orElseGet(() -> new Subscription(userId, Subscription.Provider.PAYSTACK, Subscription.Status.ACTIVE));
            s.setProvider(Subscription.Provider.PAYSTACK);
            s.setStatus(Subscription.Status.ACTIVE);
            s.setCurrency(t.currency());
            s.setAmountMinor(t.amountMinor());
            if (known != null && known.nextPaymentDate() != null) {
                s.setCurrentPeriodEnd(known.nextPaymentDate());
            } else {
                // Until Paystack tells us the next payment date (subscription.create), cover one month.
                OffsetDateTime base = s.getCurrentPeriodEnd() != null && s.getCurrentPeriodEnd().isAfter(paidAt)
                        ? s.getCurrentPeriodEnd() : paidAt;
                s.setCurrentPeriodEnd(base.plusMonths(1));
            }
            s.touch();
            subscriptionRepository.save(s);
        });
        log.info("[Billing] Pro payment {} recorded for user [{}]", t.reference(), userId);
    }

    /** subscription.create / not_renew / disable, invoice.update: refresh the subscription from Paystack. */
    public void refreshSubscription(String subscriptionCode, String customerCode) {
        SubscriptionInfo info = fetch(subscriptionCode);
        String customer = info.customerCode() != null ? info.customerCode() : customerCode;
        UUID userId = subscriptionRepository.findBySubscriptionCode(subscriptionCode).map(Subscription::getUserId)
                .orElseGet(() -> customer == null ? null
                        : customerRepository.findByCustomerCode(customer).map(BillingCustomer::getUserId).orElse(null));
        if (userId == null) {
            log.warn("[Billing] Subscription {} matches no Orvix user; ignored", subscriptionCode);
            return;
        }
        tx.executeWithoutResult(st -> {
            Subscription s = subscriptionRepository.findByUserId(userId)
                    .orElseGet(() -> new Subscription(userId, Subscription.Provider.PAYSTACK, Subscription.Status.ACTIVE));
            s.setProvider(Subscription.Provider.PAYSTACK);
            s.setSubscriptionCode(info.subscriptionCode());
            if (info.emailToken() != null) s.setEmailToken(info.emailToken());
            s.setStatus(mapStatus(info.status()));
            if (info.currency() != null) s.setCurrency(info.currency());
            if (info.amountMinor() > 0) s.setAmountMinor(info.amountMinor());
            if (info.nextPaymentDate() != null && s.getStatus() != Subscription.Status.CANCELLED) {
                s.setCurrentPeriodEnd(info.nextPaymentDate());
            }
            s.touch();
            subscriptionRepository.save(s);
        });
    }

    /** invoice.payment_failed: Paystack retries; the plan keeps running until its period ends. */
    public void markPastDue(String subscriptionCode) {
        tx.executeWithoutResult(st -> subscriptionRepository.findBySubscriptionCode(subscriptionCode).ifPresent(s -> {
            s.setStatus(Subscription.Status.PAST_DUE);
            s.touch();
            subscriptionRepository.save(s);
        }));
    }

    static Subscription.Status mapStatus(String paystackStatus) {
        return switch (paystackStatus == null ? "" : paystackStatus) {
            case "active" -> Subscription.Status.ACTIVE;
            case "non-renewing" -> Subscription.Status.NON_RENEWING;
            case "attention" -> Subscription.Status.PAST_DUE;
            default -> Subscription.Status.CANCELLED; // completed, cancelled
        };
    }

    // ── Administrators ──────────────────────────────────────────────────────────

    public PageResponse<AdminSubscriptionRow> adminSubscriptions(UUID adminId, int page, int size) {
        adminAccess.requireAdmin(adminId);
        Page<Subscription> result = subscriptionRepository.findAll(PageRequest.of(PageResponse.page(page), PageResponse.size(size),
                Sort.by(Sort.Direction.DESC, "updatedAt").and(Sort.by("id"))));
        Map<UUID, String> emails = emails(result.getContent().stream().map(Subscription::getUserId).toList());
        return PageResponse.of(result, s -> new AdminSubscriptionRow(s.getUserId(), emails.get(s.getUserId()),
                s.getProvider().name(), s.getStatus().name(), s.getCurrentPeriodEnd(), s.getCurrency(), s.getAmountMinor(),
                s.getNote(), s.getUpdatedAt()));
    }

    public PageResponse<AdminPaymentRow> adminPayments(UUID adminId, int page, int size) {
        adminAccess.requireAdmin(adminId);
        Page<Payment> result = paymentRepository.findAllByOrderByCreatedAtDesc(PageRequest.of(PageResponse.page(page), PageResponse.size(size)));
        Map<UUID, String> emails = emails(result.getContent().stream().map(Payment::getUserId).filter(Objects::nonNull).toList());
        return PageResponse.of(result, p -> new AdminPaymentRow(p.getId(), p.getUserId(), emails.get(p.getUserId()),
                p.getKind().name(), p.getStatus().name(), p.getAmountMinor(), p.getCurrency(), p.getReference(),
                p.getDescription(), p.getPaidAt(), p.getCreatedAt()));
    }

    /** Gives a user Pro until a date, free of charge (a comp). Not allowed over a paid subscription. */
    public void grant(UUID adminId, UUID userId, OffsetDateTime until, String note) {
        adminAccess.requireAdmin(adminId);
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        if (until == null || !until.isAfter(OffsetDateTime.now())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a date in the future.");
        }
        String why = note == null ? "" : note.trim();
        if (why.isEmpty() || why.length() > 500) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Record why (up to 500 characters).");
        }
        tx.executeWithoutResult(st -> {
            Subscription s = subscriptionRepository.findByUserId(userId).orElse(null);
            if (s != null && s.getProvider() == Subscription.Provider.PAYSTACK && s.isPro(OffsetDateTime.now())) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "This user is paying for Pro.");
            }
            if (s == null) s = new Subscription(userId, Subscription.Provider.COMP, Subscription.Status.ACTIVE);
            s.setProvider(Subscription.Provider.COMP);
            s.setStatus(Subscription.Status.ACTIVE);
            s.setCurrentPeriodEnd(until);
            s.setGrantedBy(adminId);
            s.setNote(why);
            s.touch();
            subscriptionRepository.save(s);
            auditService.logAdminAction(adminId, "Pro Granted", "USER", userId,
                    user.getEmail() + " until " + until.toLocalDate() + ": " + why);
        });
    }

    public void revokeGrant(UUID adminId, UUID userId) {
        adminAccess.requireAdmin(adminId);
        tx.executeWithoutResult(st -> {
            Subscription s = subscriptionRepository.findByUserId(userId)
                    .filter(x -> x.getProvider() == Subscription.Provider.COMP)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "This user has no granted Pro."));
            s.setStatus(Subscription.Status.CANCELLED);
            s.setCurrentPeriodEnd(OffsetDateTime.now());
            s.touch();
            subscriptionRepository.save(s);
            auditService.logAdminAction(adminId, "Pro Grant Revoked", "USER", userId,
                    userRepository.findById(userId).map(User::getEmail).orElse(userId.toString()));
        });
    }

    // ── Helpers ─────────────────────────────────────────────────────────────────

    private String customerCode(User user) {
        return customerRepository.findById(user.getId()).map(BillingCustomer::getCustomerCode).orElseGet(() -> {
            String code = paystack.createCustomer(user.getEmail(), user.getFirstName(), user.getLastName(),
                    Map.of("user_id", user.getId().toString()));
            customerRepository.save(new BillingCustomer(user.getId(), PROVIDER, code));
            return code;
        });
    }

    private UUID resolveUser(JsonNode metadata, String customerCode, String reference) {
        UUID byPayment = paymentRepository.findByReference(reference).map(Payment::getUserId).orElse(null);
        if (byPayment != null) return byPayment;
        // Our metadata is only trusted together with a matching customer (it rides along on every charge).
        UUID byCustomer = customerCode == null ? null
                : customerRepository.findByCustomerCode(customerCode).map(BillingCustomer::getUserId).orElse(null);
        String meta = metadata.path("user_id").asText(null);
        if (byCustomer != null && meta != null && !byCustomer.toString().equals(meta)) {
            log.warn("[Billing] Charge {}: metadata user does not match the customer; using the customer", reference);
        }
        return byCustomer;
    }

    private SubscriptionInfo fetch(String code) {
        return paystack.fetchSubscription(code);
    }

    private Map<UUID, String> emails(List<UUID> ids) {
        return userRepository.findAllById(ids.stream().distinct().toList()).stream()
                .collect(Collectors.toMap(User::getId, User::getEmail, (a, b) -> a));
    }

    private static PaymentView view(Payment p) {
        return new PaymentView(p.getId(), p.getKind().name(), p.getStatus().name(), p.getAmountMinor(), p.getCurrency(),
                p.getDescription(), p.getPaidAt(), p.getCreatedAt());
    }
}

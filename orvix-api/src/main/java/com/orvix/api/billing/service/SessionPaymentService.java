package com.orvix.api.billing.service;

import com.orvix.api.audit.service.AuditService;
import com.orvix.api.billing.entity.MentorPayoutAccount;
import com.orvix.api.billing.entity.Payment;
import com.orvix.api.billing.paystack.PaystackClient;
import com.orvix.api.billing.paystack.PaystackClient.Bank;
import com.orvix.api.billing.paystack.PaystackClient.TransactionInfo;
import com.orvix.api.billing.paystack.PaystackException;
import com.orvix.api.billing.repository.MentorPayoutAccountRepository;
import com.orvix.api.billing.repository.PaymentRepository;
import com.orvix.api.billing.repository.SessionPaymentQueries;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.BookedMentorSession.PaymentStatus;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.SessionStatus;
import com.orvix.api.mentorship.repository.BookedMentorSessionRepository;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Paid mentor sessions: mentor payout accounts (Paystack subaccounts), charging a booking with the
 * mentor's share routed to them and Orvix's commission as a flat transaction charge, lapsing unpaid
 * bookings, and refunds when a paid session is cancelled.
 */
@Service
public class SessionPaymentService {

    private static final Logger log = LoggerFactory.getLogger(SessionPaymentService.class);
    public static final String CURRENCY = "NGN";
    /** ₦1,000 to ₦1,000,000 per session. */
    public static final long MIN_PRICE_MINOR = 100_000;
    public static final long MAX_PRICE_MINOR = 100_000_000;
    static final Duration PAYMENT_WINDOW = Duration.ofMinutes(30);
    private static final Duration BANKS_CACHE = Duration.ofHours(6);

    public record PayoutView(String bankName, String accountName, String accountLast4, String currency) {}

    private final BillingSettings settings;
    private final PaystackClient paystack;
    private final MentorPayoutAccountRepository payoutRepository;
    private final PaymentRepository paymentRepository;
    private final BookedMentorSessionRepository sessionRepository;
    private final SessionPaymentQueries sessionQueries;
    private final HumanMentorProfileRepository mentorProfiles;
    private final UserRepository userRepository;
    private final TimelineService timelineService;
    private final AuditService auditService;
    private final TransactionTemplate tx;
    /** For work done after another transaction committed, which must not join that finished transaction. */
    private final TransactionTemplate txNew;
    private final String frontendUrl;
    private volatile List<Bank> banks;
    private volatile Instant banksFetchedAt = Instant.EPOCH;

    public SessionPaymentService(BillingSettings settings, PaystackClient paystack, MentorPayoutAccountRepository payoutRepository,
                                 PaymentRepository paymentRepository, BookedMentorSessionRepository sessionRepository,
                                 SessionPaymentQueries sessionQueries, HumanMentorProfileRepository mentorProfiles,
                                 UserRepository userRepository,
                                 TimelineService timelineService, AuditService auditService,
                                 PlatformTransactionManager transactionManager,
                                 @Value("${app.frontend-url:http://localhost:3000}") String frontendUrl) {
        this.settings = settings;
        this.paystack = paystack;
        this.payoutRepository = payoutRepository;
        this.paymentRepository = paymentRepository;
        this.sessionRepository = sessionRepository;
        this.sessionQueries = sessionQueries;
        this.mentorProfiles = mentorProfiles;
        this.userRepository = userRepository;
        this.timelineService = timelineService;
        this.auditService = auditService;
        this.tx = new TransactionTemplate(transactionManager);
        this.txNew = new TransactionTemplate(transactionManager);
        this.txNew.setPropagationBehavior(org.springframework.transaction.TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.frontendUrl = frontendUrl.endsWith("/") ? frontendUrl.substring(0, frontendUrl.length() - 1) : frontendUrl;
    }

    // ── Mentor payouts ─────────────────────────────────────────────────────────

    public boolean paymentsEnabled() {
        return settings.paymentsConfigured();
    }

    public List<Bank> banks() {
        requireEnabled();
        if (banks == null || banksFetchedAt.plus(BANKS_CACHE).isBefore(Instant.now())) {
            try {
                banks = paystack.listBanks(CURRENCY);
                banksFetchedAt = Instant.now();
            } catch (PaystackException e) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Couldn't load the list of banks. Try again in a moment.");
            }
        }
        return banks;
    }

    public PayoutView payout(UUID mentorUserId) {
        return payoutRepository.findById(mentorUserId).map(SessionPaymentService::view).orElse(null);
    }

    public boolean payoutReady(UUID mentorUserId) {
        return paymentsEnabled() && payoutRepository.existsById(mentorUserId);
    }

    /** Verifies the account with the bank, then creates the mentor's payout subaccount. */
    public PayoutView setupPayout(UUID mentorUserId, String bankCode, String accountNumber) {
        requireEnabled();
        String number = accountNumber == null ? "" : accountNumber.replaceAll("\\s", "");
        if (!number.matches("\\d{10}")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter your 10-digit account number.");
        }
        Bank bank = banks().stream().filter(b -> b.code().equals(bankCode)).findFirst()
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose your bank from the list."));
        User user = userRepository.findById(mentorUserId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found."));
        String accountName;
        PaystackClient.Subaccount sub;
        try {
            accountName = paystack.resolveAccountName(number, bank.code());
        } catch (PaystackException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The bank couldn't confirm that account number. Check it and try again.");
        }
        try {
            sub = paystack.createSubaccount("Orvix mentor " + displayName(user), bank.code(), number);
        } catch (PaystackException e) {
            log.warn("[Billing] Creating a payout subaccount for [{}] failed: {}", mentorUserId, e.getMessage());
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Couldn't set up payouts with Paystack. Try again in a moment.");
        }
        String last4 = number.substring(6);
        MentorPayoutAccount saved = tx.execute(st -> {
            MentorPayoutAccount account = payoutRepository.findById(mentorUserId).orElseGet(() -> new MentorPayoutAccount(mentorUserId));
            account.set(sub.code(), bank.code(), sub.bankName() == null || sub.bankName().isBlank() ? bank.name() : sub.bankName(),
                    accountName, last4, CURRENCY);
            return payoutRepository.save(account);
        });
        auditService.logEvent(mentorUserId, "Payout Account Set", bank.name() + " ****" + last4);
        return view(saved);
    }

    // ── Charging a booking ─────────────────────────────────────────────────────

    /** Marks a new paid booking as awaiting payment (inside the booking's transaction). */
    public void holdForPayment(BookedMentorSession session, HumanMentorProfile mentor) {
        session.awaitPayment(mentor.getSessionPriceMinor(), CURRENCY, OffsetDateTime.now().plus(PAYMENT_WINDOW));
    }

    /**
     * Opens the Paystack checkout for a booking that is awaiting payment. Called after the booking is
     * committed; if Paystack refuses, the booking is released so the slot frees up at once.
     */
    public String startCheckout(UUID sessionId) {
        BookedMentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found."));
        UUID mentorUserId = mentorUserId(session);
        MentorPayoutAccount payout = mentorUserId == null ? null : payoutRepository.findById(mentorUserId).orElse(null);
        User engineer = userRepository.findById(session.getEngineerId()).orElse(null);
        if (payout == null || engineer == null || !paymentsEnabled()) {
            release(sessionId);
            throw new ResponseStatusException(HttpStatus.CONFLICT, "This mentor can't take paid bookings right now.");
        }
        long price = session.getPriceMinor();
        long commission = Math.round(price * settings.sessionCommissionPercent() / 100.0);
        String reference = "orvix_ses_" + UUID.randomUUID().toString().replace("-", "");
        tx.executeWithoutResult(st -> {
            Payment payment = new Payment(session.getEngineerId(), Payment.Kind.SESSION, "PAYSTACK", reference,
                    Payment.Status.PENDING, price, CURRENCY, "Mentor session");
            payment.setBookedSessionId(sessionId);
            paymentRepository.save(payment);
        });
        try {
            PaystackClient.Checkout checkout = paystack.initializeTransaction(new PaystackClient.InitializeRequest(
                    engineer.getEmail(), price, CURRENCY, null, reference, frontendUrl + "/sessions/payment-return",
                    Map.of("kind", "SESSION", "session_id", sessionId.toString(), "user_id", engineer.getId().toString()),
                    payout.getSubaccountCode(), commission));
            tx.executeWithoutResult(st -> sessionRepository.findById(sessionId).ifPresent(s -> {
                s.setPaymentCheckout(reference, checkout.authorizationUrl());
                sessionRepository.save(s);
            }));
            return checkout.authorizationUrl();
        } catch (PaystackException e) {
            log.warn("[Billing] Session checkout {} failed: {}", sessionId, e.getMessage());
            release(sessionId);
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Couldn't start the payment. The slot was released; try booking again.");
        }
    }

    /** From the browser's return from checkout. */
    public BookedMentorSession verify(UUID engineerId, String reference) {
        Payment payment = reference == null ? null : paymentRepository.findByReference(reference).orElse(null);
        if (payment == null || payment.getKind() != Payment.Kind.SESSION || !engineerId.equals(payment.getUserId())) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Payment not found.");
        }
        try {
            applyCharge(paystack.verifyTransaction(reference));
        } catch (PaystackException e) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "Couldn't confirm the payment with Paystack yet. Refresh in a moment.");
        }
        return sessionRepository.findById(payment.getBookedSessionId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Session not found."));
    }

    /** A session payment reported by a webhook or a verification. Idempotent. */
    public void applyCharge(TransactionInfo t) {
        Payment payment = paymentRepository.findByReference(t.reference()).orElse(null);
        if (payment == null || payment.getKind() != Payment.Kind.SESSION || payment.getBookedSessionId() == null) {
            log.warn("[Billing] Session charge {} matches no booking; ignored", t.reference());
            return;
        }
        UUID sessionId = payment.getBookedSessionId();
        if (!t.succeeded()) {
            if ("failed".equals(t.status())) {
                tx.executeWithoutResult(st -> paymentRepository.findByReference(t.reference())
                        .filter(p -> p.getStatus() == Payment.Status.PENDING)
                        .ifPresent(p -> {
                            p.setStatus(Payment.Status.FAILED);
                            paymentRepository.save(p);
                        }));
            }
            return;
        }
        if (t.amountMinor() < payment.getAmountMinor() || !CURRENCY.equals(t.currency())) {
            log.error("[Billing] Session charge {} paid {} {} instead of {} {}; not confirming", t.reference(),
                    t.amountMinor(), t.currency(), payment.getAmountMinor(), CURRENCY);
            return;
        }
        OffsetDateTime paidAt = t.paidAt() != null ? t.paidAt() : OffsetDateTime.now();
        Boolean confirmed = tx.execute(st -> {
            if (paymentRepository.markSucceeded(t.reference(), paidAt, t.amountMinor(), t.currency()) != 1) return null;
            BookedMentorSession s = sessionRepository.findById(sessionId).orElse(null);
            if (s == null) return false;
            if (s.getStatus() == SessionStatus.PENDING && s.getPaymentStatus() == PaymentStatus.AWAITING) {
                s.setPaymentStatus(PaymentStatus.PAID);
                s.setStatus(SessionStatus.SCHEDULED);
                s.setUpdatedAt(OffsetDateTime.now());
                sessionRepository.save(s);
                return true;
            }
            // Paid after the booking lapsed or was cancelled: mark it paid so the refund below runs.
            s.setPaymentStatus(PaymentStatus.PAID);
            sessionRepository.save(s);
            return false;
        });
        if (confirmed == null) return; // Already applied.
        if (confirmed) {
            BookedMentorSession s = sessionRepository.findById(sessionId).orElseThrow();
            record(s.getEngineerId(), "MENTOR_SESSION_CREATED", sessionId);
            UUID mentor = mentorUserId(s);
            if (mentor != null) record(mentor, "MENTOR_SESSION_CREATED", sessionId);
            log.info("[Billing] Session {} paid ({})", sessionId, t.reference());
        } else {
            log.warn("[Billing] Session {} was paid after it lapsed or was cancelled; refunding", sessionId);
            refund(sessionId);
        }
    }

    /** Releases unpaid bookings whose payment window has passed (checking Paystack first). */
    @Scheduled(fixedDelayString = "${orvix.billing.unpaid-sweep-interval:PT5M}", initialDelayString = "PT1M")
    public void releaseUnpaid() {
        if (!paymentsEnabled()) return;
        for (BookedMentorSession s : sessionQueries.findTop100ByPaymentStatusAndPaymentDueByBefore(PaymentStatus.AWAITING, OffsetDateTime.now())) {
            try {
                if (s.getPaymentReference() != null) {
                    TransactionInfo t = paystack.verifyTransaction(s.getPaymentReference());
                    if (t.succeeded()) {
                        applyCharge(t); // The webhook was missed; the payment counts.
                        continue;
                    }
                }
            } catch (PaystackException e) {
                // Transaction never opened at Paystack, or Paystack unreachable: release it anyway.
            }
            release(s.getId());
        }
    }

    // ── Refunds ────────────────────────────────────────────────────────────────

    /** Refunds a paid session once the current transaction (a cancellation) has committed. */
    public void refundAfterCommit(UUID sessionId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    refund(sessionId);
                }
            });
        } else {
            refund(sessionId);
        }
    }

    /** Full refund of a paid session. Failures are recorded (REFUND_FAILED) for an administrator. */
    public void refund(UUID sessionId) {
        BookedMentorSession s = txNew.execute(st -> sessionRepository.findById(sessionId).orElse(null));
        if (s == null || s.getPaymentStatus() != PaymentStatus.PAID || s.getPaymentReference() == null) return;
        String reference = s.getPaymentReference();
        PaymentStatus outcome;
        try {
            paystack.refund(reference);
            outcome = PaymentStatus.REFUNDED;
            log.info("[Billing] Refund requested for session {} ({})", sessionId, reference);
        } catch (PaystackException e) {
            outcome = PaymentStatus.REFUND_FAILED;
            log.error("[Billing] Refund of session {} ({}) failed: {}", sessionId, reference, e.getMessage());
        }
        PaymentStatus result = outcome;
        // Often called from afterCommit(): a REQUIRED transaction there would join the committed one and be lost.
        txNew.executeWithoutResult(st -> {
            sessionRepository.findById(sessionId).ifPresent(x -> {
                x.setPaymentStatus(result);
                sessionRepository.save(x);
            });
            if (result == PaymentStatus.REFUNDED) {
                paymentRepository.findByReference(reference).ifPresent(p -> {
                    p.setStatus(Payment.Status.REFUNDED);
                    paymentRepository.save(p);
                });
            }
        });
    }

    // ── Helpers ─────────────────────────────────────────────────────────────────

    private void release(UUID sessionId) {
        tx.executeWithoutResult(st -> sessionRepository.findById(sessionId)
                .filter(s -> s.getStatus() == SessionStatus.PENDING && s.getPaymentStatus() == PaymentStatus.AWAITING)
                .ifPresent(s -> {
                    s.setStatus(SessionStatus.CANCELLED);
                    s.setPaymentStatus(PaymentStatus.EXPIRED);
                    s.setUpdatedAt(OffsetDateTime.now());
                    sessionRepository.save(s);
                    if (s.getPaymentReference() != null) {
                        paymentRepository.findByReference(s.getPaymentReference())
                                .filter(p -> p.getStatus() == Payment.Status.PENDING)
                                .ifPresent(p -> {
                                    p.setStatus(Payment.Status.FAILED);
                                    paymentRepository.save(p);
                                });
                    }
                }));
    }

    private UUID mentorUserId(BookedMentorSession s) {
        return mentorProfiles.findById(s.getMentorId()).map(HumanMentorProfile::getUserId).orElse(null);
    }

    private void record(UUID userId, String event, UUID sessionId) {
        try {
            timelineService.recordEvent(userId, event, sessionId);
        } catch (RuntimeException e) {
            log.warn("[Billing] Timeline event {} for session {} not recorded: {}", event, sessionId, e.getClass().getSimpleName());
        }
    }

    private void requireEnabled() {
        if (!paymentsEnabled()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "Payments aren't set up yet.");
        }
    }

    private static String displayName(User u) {
        String name = ((u.getFirstName() == null ? "" : u.getFirstName()) + " " + (u.getLastName() == null ? "" : u.getLastName())).trim();
        return name.isEmpty() ? u.getEmail().split("@")[0] : name;
    }

    private static PayoutView view(MentorPayoutAccount a) {
        return new PayoutView(a.getBankName(), a.getAccountName(), a.getAccountLast4(), a.getCurrency());
    }
}

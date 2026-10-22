package com.orvix.api.billing;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.billing.entity.Payment;
import com.orvix.api.billing.repository.MentorPayoutAccountRepository;
import com.orvix.api.billing.repository.PaymentRepository;
import com.orvix.api.billing.service.SessionPaymentService;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.MentorApprovalStatus;
import com.orvix.api.mentorship.entity.SessionStatus;
import com.orvix.api.mentorship.repository.BookedMentorSessionRepository;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Paid mentor sessions end to end against a fake Paystack API. */
@SpringBootTest(properties = "orvix.billing.unpaid-sweep-interval=PT1H")
@AutoConfigureMockMvc
@Testcontainers
class SessionPaymentIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    static final String SECRET = "sk_test_orvix_fake_paystack_secret";
    static final FakePaystack paystack = FakePaystack.start(SECRET);

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("orvix.billing.provider", () -> "paystack");
        registry.add("orvix.billing.paystack.secret-key", () -> SECRET);
        registry.add("orvix.billing.paystack.base-url", paystack::url);
    }

    @AfterAll
    static void stop() {
        paystack.server.stop(0);
    }

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired HumanMentorProfileRepository profileRepository;
    @Autowired BookedMentorSessionRepository sessionRepository;
    @Autowired PaymentRepository paymentRepository;
    @Autowired MentorPayoutAccountRepository payoutRepository;
    @Autowired SessionPaymentService sessionPayments;
    @Autowired JdbcTemplate jdbc;
    @Autowired JwtService jwtService;

    private User mentor;
    private User engineer;
    private HumanMentorProfile profile;
    private OffsetDateTime slot;

    @BeforeEach
    void setUp() {
        mentor = user("Bola", Role.ENGINEER);
        engineer = user("Ada", Role.ENGINEER);
        HumanMentorProfile p = new HumanMentorProfile(mentor.getId(), "Staff engineer at a fintech", "Bio", "Paystack", "Staff Engineer", 9);
        p.review(MentorApprovalStatus.APPROVED, mentor.getId(), null);
        p.setPublished(true);
        p.setCalendlyUrl("https://calendly.com/bola/30min");
        p.setSchedulingConnected(true);
        profile = profileRepository.save(p);
        slot = OffsetDateTime.now().plusDays(3).truncatedTo(ChronoUnit.HOURS);
    }

    private User user(String name, Role role) {
        return userRepository.save(new User(UUID.randomUUID(), name.toLowerCase() + "-" + UUID.randomUUID() + "@orvix.test",
                "hash", name, "Tester", true, role, LocalDateTime.now()));
    }

    private ResultActions as(User u, MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.header("Authorization", "Bearer " + jwtService.generateToken(u))
                .contentType(MediaType.APPLICATION_JSON));
    }

    private String booking(OffsetDateTime start) {
        return "{\"topic\":\"SYSTEM_DESIGN\",\"scheduledStart\":\"" + start + "\",\"scheduledEnd\":\"" + start.plusHours(1)
                + "\",\"timezone\":\"Africa/Lagos\"}";
    }

    private void pricedWithPayout() throws Exception {
        as(mentor, put("/api/v1/mentors/me").content("{\"sessionPriceNaira\":15000}")).andExpect(status().isOk());
        as(mentor, put("/api/v1/billing/payout").content("{\"bankCode\":\"058\",\"accountNumber\":\"0123456789\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void aPaidMentorNeedsAPayoutAccountAndOnlyTheLastFourDigitsAreKept() throws Exception {
        as(mentor, put("/api/v1/mentors/me").content("{\"sessionPriceNaira\":500}")).andExpect(status().isBadRequest());
        as(mentor, put("/api/v1/mentors/me").content("{\"sessionPriceNaira\":15000}"))
                .andExpect(jsonPath("$.sessionPriceMinor").value(1500000));
        as(engineer, get("/api/v1/mentors/" + profile.getId() + "/booking")).andExpect(jsonPath("$.canBook").value(false));

        as(mentor, get("/api/v1/billing/banks")).andExpect(jsonPath("$[0].code").value("058"));
        as(mentor, put("/api/v1/billing/payout").content("{\"bankCode\":\"058\",\"accountNumber\":\"12345\"}"))
                .andExpect(status().isBadRequest());
        as(mentor, put("/api/v1/billing/payout").content("{\"bankCode\":\"058\",\"accountNumber\":\"0123456789\"}"))
                .andExpect(jsonPath("$.mentorSharePercent").value(80))
                .andExpect(jsonPath("$.account.accountName").value("BOLA ADEYEMI"))
                .andExpect(jsonPath("$.account.accountLast4").value("6789"));
        String stored = jdbc.queryForObject("SELECT row_to_json(a)::text FROM mentor_payout_accounts a WHERE user_id = ?",
                String.class, mentor.getId());
        assertFalse(stored.contains("0123456789"), "the full account number must not be stored");

        as(engineer, get("/api/v1/mentors/" + profile.getId() + "/booking"))
                .andExpect(jsonPath("$.canBook").value(true))
                .andExpect(jsonPath("$.sessionPriceMinor").value(1500000));
    }

    @Test
    void bookingHoldsTheSlotUntilPaidThenAnAdminCancellationRefundsIt() throws Exception {
        pricedWithPayout();
        String body = as(engineer, post("/api/v1/mentors/" + profile.getId() + "/book").content(booking(slot)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.paymentStatus").value("AWAITING"))
                .andExpect(jsonPath("$.paymentUrl").value("https://checkout.paystack.test/pay"))
                .andReturn().getResponse().getContentAsString();
        UUID sessionId = UUID.fromString(objectMapper.readTree(body).get("id").asText());
        String reference = sessionRepository.findById(sessionId).orElseThrow().getPaymentReference();

        // Split: the mentor's subaccount, Orvix's 20% as a flat charge.
        JsonNode init = paystack.initializations.get(reference);
        assertEquals(1500000, init.get("amount").asLong());
        assertEquals("NGN", init.get("currency").asText());
        assertTrue(init.get("subaccount").asText().startsWith("ACCT_"));
        assertEquals(300000, init.get("transaction_charge").asLong());
        assertTrue(init.get("callback_url").asText().endsWith("/sessions/payment-return"));

        // The unpaid booking holds the slot.
        User other = user("Chidi", Role.ENGINEER);
        as(other, post("/api/v1/mentors/" + profile.getId() + "/book").content(booking(slot)))
                .andExpect(status().is4xxClientError());

        // Paid: confirmed from the return page; the webhook afterwards changes nothing.
        paystack.transactions.put(reference, paystack.sessionTransaction(reference, "success", 1500000, engineer, sessionId.toString()));
        as(engineer, post("/api/v1/billing/session-payments/verify").content("{\"reference\":\"" + reference + "\"}"))
                .andExpect(jsonPath("$.status").value("SCHEDULED"))
                .andExpect(jsonPath("$.paymentStatus").value("PAID"));
        String event = "{\"event\":\"charge.success\",\"data\":{\"reference\":\"" + reference + "\"}}";
        mockMvc.perform(post("/api/v1/billing/paystack/webhook").contentType(MediaType.APPLICATION_JSON).content(event)
                .header("x-paystack-signature", BillingIntegrationTest.sign(event))).andExpect(status().isOk());
        assertEquals(SessionStatus.SCHEDULED, sessionRepository.findById(sessionId).orElseThrow().getStatus());

        // Someone else cannot verify this payment.
        as(other, post("/api/v1/billing/session-payments/verify").content("{\"reference\":\"" + reference + "\"}"))
                .andExpect(status().isNotFound());

        // An administrator cancels it: refunded in full.
        User admin = user("Admin", Role.ADMIN);
        as(admin, post("/api/v1/admin/sessions/" + sessionId + "/cancel").content("{\"reason\":\"Mentor fell ill\"}"))
                .andExpect(status().isNoContent());
        assertTrue(paystack.refunds.contains(reference));
        BookedMentorSession cancelled = sessionRepository.findById(sessionId).orElseThrow();
        assertEquals(SessionStatus.CANCELLED, cancelled.getStatus());
        assertEquals(BookedMentorSession.PaymentStatus.REFUNDED, cancelled.getPaymentStatus());
        assertEquals(Payment.Status.REFUNDED, paymentRepository.findByReference(reference).orElseThrow().getStatus());
    }

    @Test
    void anUnpaidBookingLapsesAndALatePaymentIsRefunded() throws Exception {
        pricedWithPayout();
        String body = as(engineer, post("/api/v1/mentors/" + profile.getId() + "/book").content(booking(slot.plusDays(1))))
                .andReturn().getResponse().getContentAsString();
        UUID sessionId = UUID.fromString(objectMapper.readTree(body).get("id").asText());
        BookedMentorSession s = sessionRepository.findById(sessionId).orElseThrow();
        String reference = s.getPaymentReference();
        s.awaitPayment(s.getPriceMinor(), "NGN", OffsetDateTime.now().minusMinutes(1)); // the window has passed
        sessionRepository.save(s);
        paystack.transactions.put(reference, paystack.sessionTransaction(reference, "abandoned", 1500000, engineer, sessionId.toString()));

        sessionPayments.releaseUnpaid();
        BookedMentorSession lapsed = sessionRepository.findById(sessionId).orElseThrow();
        assertEquals(SessionStatus.CANCELLED, lapsed.getStatus());
        assertEquals(BookedMentorSession.PaymentStatus.EXPIRED, lapsed.getPaymentStatus());

        // The slot is free again.
        User other = user("Chidi", Role.ENGINEER);
        as(other, post("/api/v1/mentors/" + profile.getId() + "/book").content(booking(slot.plusDays(1))))
                .andExpect(status().isOk());

        // The engineer pays anyway, late: Orvix refunds rather than keeping the money.
        paystack.transactions.put(reference, paystack.sessionTransaction(reference, "success", 1500000, engineer, sessionId.toString()));
        String event = "{\"event\":\"charge.success\",\"data\":{\"reference\":\"" + reference + "\"}}";
        mockMvc.perform(post("/api/v1/billing/paystack/webhook").contentType(MediaType.APPLICATION_JSON).content(event)
                .header("x-paystack-signature", BillingIntegrationTest.sign(event))).andExpect(status().isOk());
        assertTrue(paystack.refunds.contains(reference));
        assertEquals(SessionStatus.CANCELLED, sessionRepository.findById(sessionId).orElseThrow().getStatus());
    }

    @Test
    void anUnderpaymentDoesNotConfirmTheSession() throws Exception {
        pricedWithPayout();
        String body = as(engineer, post("/api/v1/mentors/" + profile.getId() + "/book").content(booking(slot.plusDays(2))))
                .andReturn().getResponse().getContentAsString();
        UUID sessionId = UUID.fromString(objectMapper.readTree(body).get("id").asText());
        String reference = sessionRepository.findById(sessionId).orElseThrow().getPaymentReference();
        paystack.transactions.put(reference, paystack.sessionTransaction(reference, "success", 100, engineer, sessionId.toString()));
        as(engineer, post("/api/v1/billing/session-payments/verify").content("{\"reference\":\"" + reference + "\"}"))
                .andExpect(jsonPath("$.status").value("PENDING"));
    }

    @Test
    void freeMentorsStillBookWithoutPayment() throws Exception {
        as(engineer, post("/api/v1/mentors/" + profile.getId() + "/book").content(booking(slot.plusDays(4))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("SCHEDULED"))
                .andExpect(jsonPath("$.paymentStatus").value("NONE"))
                .andExpect(jsonPath("$.paymentUrl").doesNotExist());
    }
}

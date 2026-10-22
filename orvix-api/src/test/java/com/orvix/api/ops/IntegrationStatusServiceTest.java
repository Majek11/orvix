package com.orvix.api.ops;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentor.provider.NoMentorProvider;
import com.orvix.api.mentorship.service.NoopLiveKitRoomService;
import com.orvix.api.ops.IntegrationStatus.State;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.support.DefaultListableBeanFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.security.access.AccessDeniedException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class IntegrationStatusServiceTest {

    private final UserRepository users = mock(UserRepository.class);
    private final IntegrationSignals signals = new IntegrationSignals();
    private final UUID adminId = UUID.randomUUID();

    private IntegrationStatusService service(MockEnvironment env) {
        DefaultListableBeanFactory none = new DefaultListableBeanFactory();
        when(users.findById(adminId)).thenReturn(Optional.of(new User(adminId, "admin@t.dev", "h", "A", "B", true,
                Role.ADMIN, LocalDateTime.now())));
        return new IntegrationStatusService(env, users, new NoopLiveKitRoomService(), new NoMentorProvider(),
                none.getBeanProvider(com.orvix.api.billing.paystack.PaystackClient.class),
                none.getBeanProvider(com.orvix.api.billing.service.BillingSettings.class), signals,
                none.getBeanProvider(JavaMailSender.class), none.getBeanProvider(JdbcTemplate.class),
                none.getBeanProvider(Flyway.class), new ObjectMapper(), "http://127.0.0.1:9/unused");
    }

    private static IntegrationStatus find(List<IntegrationStatus> report, String key) {
        return report.stream().filter(s -> s.key().equals(key)).findFirst().orElseThrow();
    }

    @Test
    void productionRejectsDevelopmentDefaultsAndNamesOnlyTheVariable() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("jwt.secret", "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970")
                .withProperty("github.encryption-key", "short");
        env.setActiveProfiles("prod");
        IntegrationStatus secrets = find(service(env).configReport(null), "core_secrets");
        assertThat(secrets.state()).isEqualTo(State.MISCONFIGURED);
        assertThat(secrets.summary()).contains("JWT_SECRET is a public development value",
                "GITHUB_ENCRYPTION_KEY must be at least 32 bytes");
        assertThat(secrets.summary()).doesNotContain("404E6352", "short");
    }

    @Test
    void developmentDefaultsAreOnlyANoteLocally() {
        MockEnvironment env = new MockEnvironment()
                .withProperty("jwt.secret", "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970")
                .withProperty("github.encryption-key", "0123456789abcdef0123456789abcdef");
        IntegrationStatus secrets = find(service(env).configReport(null), "core_secrets");
        assertThat(secrets.state()).isEqualTo(State.CONFIGURED);
        assertThat(secrets.summary()).contains("fine locally");
    }

    @Test
    void missingRequiredServicesAreOffWithTheConsequenceSpelledOut() {
        List<IntegrationStatus> report = service(new MockEnvironment()).configReport("https://api.example.com");
        IntegrationStatus email = find(report, "email");
        assertThat(email.state()).isEqualTo(State.OFF);
        assertThat(email.requiredForLaunch()).isTrue();
        assertThat(email.summary()).contains("nobody can finish signing up");
        assertThat(find(report, "meet").state()).isEqualTo(State.OFF);
        assertThat(find(report, "error_monitoring").state()).isEqualTo(State.OFF);
        assertThat(find(report, "meet").details()).containsEntry("webhookUrl", "https://api.example.com/api/v1/meet/livekit/webhook");
    }

    @Test
    void productionEmailNeedsARealSenderAddress() {
        MockEnvironment env = new MockEnvironment().withProperty("spring.mail.host", "smtp.example.com")
                .withProperty("app.mail.from", "no-reply@localhost");
        env.setActiveProfiles("prod");
        assertThat(find(service(env).configReport(null), "email").state()).isEqualTo(State.MISCONFIGURED);
    }

    @Test
    void rejectedWebhooksAfterTheLastSuccessMeanMisconfigured() {
        MockEnvironment env = new MockEnvironment().withProperty("github.webhook-secret", "a-real-webhook-secret-123");
        IntegrationStatusService svc = service(env);
        assertThat(find(svc.configReport(null), "github_webhook").state()).isEqualTo(State.CONFIGURED);

        signals.accepted(IntegrationSignals.Source.GITHUB_WEBHOOK);
        assertThat(find(svc.configReport(null), "github_webhook").state()).isEqualTo(State.OK);

        signals.rejected(IntegrationSignals.Source.GITHUB_WEBHOOK);
        IntegrationStatus s = find(svc.configReport(null), "github_webhook");
        assertThat(s.state()).isEqualTo(State.MISCONFIGURED);
        assertThat(s.summary()).contains("signed with a different secret than GITHUB_WEBHOOK_SECRET");
    }

    @Test
    void sentryDsnMustBeHttpsInProduction() {
        MockEnvironment env = new MockEnvironment().withProperty("sentry.dsn", "http://key@sentry.local/1");
        env.setActiveProfiles("prod");
        assertThat(find(service(env).configReport(null), "error_monitoring").state()).isEqualTo(State.MISCONFIGURED);
        MockEnvironment ok = new MockEnvironment().withProperty("sentry.dsn", "https://key@o1.ingest.sentry.io/42");
        IntegrationStatus s = find(service(ok).configReport(null), "error_monitoring");
        assertThat(s.state()).isEqualTo(State.CONFIGURED);
        assertThat(s.details()).containsEntry("ingestHost", "o1.ingest.sentry.io").doesNotContainValue("key");
    }

    @Test
    void gitHubCheckReportsAnUnreachableServerAsFailing() {
        MockEnvironment env = new MockEnvironment().withProperty("github.client-id", "Iv1.real")
                .withProperty("github.client-secret", "real-secret");
        IntegrationStatus s = service(env).check(adminId, "github_oauth", null);
        assertThat(s.state()).isEqualTo(State.FAILING);
        assertThat(s.summary()).startsWith("Could not reach GitHub").doesNotContain("real-secret");
    }

    @Test
    void nonAdminsAreRefusedByTheServiceItself() {
        IntegrationStatusService svc = service(new MockEnvironment());
        UUID engineerId = UUID.randomUUID();
        when(users.findById(engineerId)).thenReturn(Optional.of(new User(engineerId, "e@t.dev", "h", "E", "F", true,
                Role.ENGINEER, LocalDateTime.now())));
        assertThatThrownBy(() -> svc.report(engineerId, null)).isInstanceOf(AccessDeniedException.class);
        assertThatThrownBy(() -> svc.sendTestEmail(engineerId, null)).isInstanceOf(AccessDeniedException.class);
    }

    @Test
    void scrubberRemovesCredentialsAndEmails() {
        String out = SentryScrubber.scrub("GET /verify-email/abcDEF_123?x=1 /reset-password/zzz "
                + "/github/callback?code=ghcode&state=st8 Authorization: Bearer tok.en-1 "
                + "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.c2ln user maya@example.com");
        assertThat(out).doesNotContain("abcDEF_123", "zzz", "ghcode", "st8", "tok.en-1", "eyJhbGci", "maya@example.com");
        assertThat(out).contains("/verify-email/[redacted]?x=1", "code=[redacted]", "Bearer [redacted]", "[jwt]", "[email]");
        assertThat(SentryScrubber.scrub(null)).isNull();
    }

    @Test
    void smtpErrorMessagesAreShortenedAndStripCredentialsInUrls() {
        String msg = IntegrationStatusService.safeMessage(new RuntimeException("wrap",
                new IllegalStateException("535 Authentication failed for smtp://user:pw@smtp.example.com")));
        assertThat(msg).isEqualTo("535 Authentication failed for <redacted>@smtp.example.com");
        assertThat(IntegrationStatusService.jdbcHost("jdbc:postgresql://ep-x.neon.tech/orvix?sslmode=require"))
                .isEqualTo("ep-x.neon.tech");
    }
}

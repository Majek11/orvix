package com.orvix.api.github.service;

import org.junit.jupiter.api.Test;
import org.springframework.core.env.Environment;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Ensures a prod instance refuses to start with the public default webhook secret. */
class GitHubWebhookServiceSecretTest {

    private GitHubWebhookService build(String[] profiles, String secret) {
        Environment env = mock(Environment.class);
        when(env.getActiveProfiles()).thenReturn(profiles);
        return new GitHubWebhookService(null, null, null, null, null, null, null, env, secret);
    }

    @Test
    void prodWithDefaultSecretFailsFast() {
        GitHubWebhookService svc = build(new String[]{"prod"}, GitHubWebhookService.DEFAULT_WEBHOOK_SECRET);
        assertThatThrownBy(svc::validateSecret).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void prodWithBlankSecretFailsFast() {
        GitHubWebhookService svc = build(new String[]{"prod"}, "  ");
        assertThatThrownBy(svc::validateSecret).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void prodWithRealSecretStarts() {
        GitHubWebhookService svc = build(new String[]{"prod"}, "a-real-strong-secret-value");
        assertThatCode(svc::validateSecret).doesNotThrowAnyException();
    }

    @Test
    void nonProdWithDefaultSecretIsAllowed() {
        GitHubWebhookService svc = build(new String[]{"dev"}, GitHubWebhookService.DEFAULT_WEBHOOK_SECRET);
        assertThatCode(svc::validateSecret).doesNotThrowAnyException();
    }
}

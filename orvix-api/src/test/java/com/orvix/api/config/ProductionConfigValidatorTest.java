package com.orvix.api.config;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.config.YamlPropertiesFactoryBean;
import org.springframework.core.io.ClassPathResource;
import org.springframework.mock.env.MockEnvironment;

import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** A prod instance must refuse to start on missing / dev-default / insecure configuration. */
class ProductionConfigValidatorTest {

    private static final String STRONG = "k3Jx9vQp2LmZr7TsW4yBn8HdF6cGa1Ue5oIq0RtY";

    private MockEnvironment validProd() {
        return new MockEnvironment()
                .withProperty("jwt.secret", STRONG)
                .withProperty("github.encryption-key", STRONG)
                .withProperty("github.webhook-secret", STRONG)
                .withProperty("github.client-id", "Iv1.realclientid")
                .withProperty("github.client-secret", STRONG)
                .withProperty("orvix.bff.shared-secret", STRONG)
                .withProperty("app.frontend-url", "https://app.example.com")
                .withProperty("github.redirect-uri", "https://api.example.com/api/v1/github/oauth/callback")
                .withProperty("cors.allowed-origins", "https://app.example.com")
                .withProperty("orvix.meet.enabled", "false");
    }

    @Test
    void validProductionConfigStarts() {
        assertThatCode(() -> new ProductionConfigValidator(validProd()).validate()).doesNotThrowAnyException();
    }

    @Test
    void missingSecretsFailFastNamingKeysOnly() {
        MockEnvironment env = new MockEnvironment().withProperty("cors.allowed-origins", "https://app.example.com");
        assertThatThrownBy(() -> new ProductionConfigValidator(env).validate())
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("jwt.secret is not set")
                .hasMessageContaining("github.encryption-key is not set")
                .hasMessageContaining("app.frontend-url is not set");
    }

    @Test
    void unresolvablePlaceholderCountsAsUnset() {
        MockEnvironment env = validProd().withProperty("jwt.secret", "${JWT_SECRET}");
        assertThatThrownBy(() -> new ProductionConfigValidator(env).validate())
                .hasMessageContaining("jwt.secret is not set");
    }

    @Test
    void devDefaultSecretsAreRejectedWithoutEchoingValue() {
        String devJwt = "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970";
        MockEnvironment env = validProd()
                .withProperty("jwt.secret", devJwt)
                .withProperty("github.encryption-key", "0123456789abcdef0123456789abcdef");
        assertThatThrownBy(() -> new ProductionConfigValidator(env).validate())
                .hasMessageContaining("jwt.secret is set to a public development default")
                .hasMessageContaining("github.encryption-key is set to a public development default")
                .satisfies(e -> assertThat(e.getMessage()).doesNotContain(devJwt));
    }

    @Test
    void shortJwtSecretIsRejected() {
        MockEnvironment env = validProd().withProperty("jwt.secret", "too-short");
        assertThatThrownBy(() -> new ProductionConfigValidator(env).validate())
                .hasMessageContaining("jwt.secret must be at least 32 bytes");
    }

    @Test
    void localhostOrHttpUrlsAreRejected() {
        MockEnvironment env = validProd()
                .withProperty("app.frontend-url", "http://localhost:3000")
                .withProperty("cors.allowed-origins", "https://app.example.com,http://localhost:3000");
        assertThatThrownBy(() -> new ProductionConfigValidator(env).validate())
                .hasMessageContaining("app.frontend-url must be an https:// URL")
                .hasMessageContaining("cors.allowed-origins contains a non-HTTPS or localhost origin");
    }

    @Test
    void enabledMeetRequiresRealLiveKitCredentials() {
        MockEnvironment env = validProd()
                .withProperty("orvix.meet.enabled", "true")
                .withProperty("orvix.meet.api-key", "devkey")
                .withProperty("orvix.meet.api-secret", "secretsecretsecretsecretsecretsecretsecret32")
                .withProperty("orvix.meet.server-url", "wss://meet.orvix.dev");
        assertThatThrownBy(() -> new ProductionConfigValidator(env).validate())
                .hasMessageContaining("orvix.meet.api-key is set to a public development default")
                .hasMessageContaining("orvix.meet.api-secret is set to a public development default")
                .hasMessageContaining("orvix.meet.server-url");
    }

    @Test
    void enabledMeetRequiresTheLiveKitProvider() {
        MockEnvironment env = validProd()
                .withProperty("orvix.meet.enabled", "true")
                .withProperty("orvix.meet.provider", "none")
                .withProperty("orvix.meet.api-key", "APIrealkey123")
                .withProperty("orvix.meet.api-secret", STRONG)
                .withProperty("orvix.meet.server-url", "wss://orvix-abc.livekit.cloud");
        assertThatThrownBy(() -> new ProductionConfigValidator(env).validate())
                .hasMessageContaining("orvix.meet.provider=livekit");
    }

    @Test
    void enabledMeetWithRealLiveKitConfigStarts() {
        MockEnvironment env = validProd()
                .withProperty("orvix.meet.enabled", "true")
                .withProperty("orvix.meet.provider", "livekit")
                .withProperty("orvix.meet.api-key", "APIrealkey123")
                .withProperty("orvix.meet.api-secret", STRONG)
                .withProperty("orvix.meet.server-url", "wss://orvix-abc.livekit.cloud");
        assertThatCode(() -> new ProductionConfigValidator(env).validate()).doesNotThrowAnyException();
    }

    @Test
    void theLocalDockerLiveKitCredentialsAreRefusedInProduction() {
        MockEnvironment env = validProd()
                .withProperty("orvix.meet.enabled", "true")
                .withProperty("orvix.meet.provider", "livekit")
                .withProperty("orvix.meet.api-key", "orvix-local-key")
                .withProperty("orvix.meet.api-secret", "orvix-local-dev-secret-change-me-0123456789")
                .withProperty("orvix.meet.server-url", "wss://orvix-abc.livekit.cloud");
        assertThatThrownBy(() -> new ProductionConfigValidator(env).validate())
                .hasMessageContaining("orvix.meet.api-key is set to a public development default")
                .hasMessageContaining("orvix.meet.api-secret is set to a public development default");
    }

    @Test
    void theWebProxySecretIsRequiredAndNotTheDevValue() {
        assertThatThrownBy(() -> new ProductionConfigValidator(validProd().withProperty("orvix.bff.shared-secret", "")).validate())
                .hasMessageContaining("orvix.bff.shared-secret is not set");
        assertThatThrownBy(() -> new ProductionConfigValidator(validProd()
                        .withProperty("orvix.bff.shared-secret", "local-bff-shared-secret-for-dev-only")).validate())
                .hasMessageContaining("orvix.bff.shared-secret is set to a public development default");
    }

    @Test
    void loggingAuthLinksIsRejectedInProduction() {
        MockEnvironment env = validProd().withProperty("app.mail.log-links", "true");
        assertThatThrownBy(() -> new ProductionConfigValidator(env).validate())
                .hasMessageContaining("app.mail.log-links");
    }

    @Test
    void disabledMeetDoesNotRequireLiveKitCredentials() {
        assertThatCode(() -> new ProductionConfigValidator(validProd()).validate()).doesNotThrowAnyException();
    }

    @Test
    void smtpWithoutSenderAddressIsRejected() {
        MockEnvironment env = validProd().withProperty("spring.mail.host", "smtp.example.com");
        assertThatThrownBy(() -> new ProductionConfigValidator(env).validate())
                .hasMessageContaining("app.mail.from");
    }

    @Test
    void prodProfileNeverLogsAuthLinksAndKeepsMeetOffByDefault() {
        YamlPropertiesFactoryBean yaml = new YamlPropertiesFactoryBean();
        yaml.setResources(new ClassPathResource("application-prod.yml"));
        Properties prod = yaml.getObject();
        assertThat(prod.getProperty("app.mail.log-links")).isEqualTo("false");
        assertThat(prod.getProperty("orvix.meet.enabled")).isEqualTo("${ORVIX_MEET_ENABLED:false}");
        assertThat(prod.getProperty("orvix.meet.allow-anytime")).isEqualTo("${ORVIX_MEET_ALLOW_ANYTIME:false}");
        // An empty spring.mail.host would enable a broken mail sender; host must come from the environment.
        assertThat(prod.getProperty("spring.mail.host")).isNull();
    }
}

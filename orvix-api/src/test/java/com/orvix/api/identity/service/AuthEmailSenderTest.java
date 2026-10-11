package com.orvix.api.identity.service;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.mail.MailSendException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.mockito.ArgumentCaptor;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AuthEmailSenderTest {

    private static ObjectProvider<JavaMailSender> provider(JavaMailSender sender) {
        StaticListableBeanFactory factory = new StaticListableBeanFactory();
        if (sender != null) {
            factory.addBean("mailSender", sender);
        }
        return factory.getBeanProvider(JavaMailSender.class);
    }

    @Test
    void sendsThroughSmtpWhenConfigured() {
        JavaMailSender mail = mock(JavaMailSender.class);
        AuthEmailSender sender = new AuthEmailSender(provider(mail), "no-reply@orvix.example", false);

        sender.send(UUID.randomUUID(), "eng@example.com", "Reset your Orvix password", "body https://x/reset?token=t", "https://x/reset?token=t");

        ArgumentCaptor<SimpleMailMessage> msg = ArgumentCaptor.forClass(SimpleMailMessage.class);
        verify(mail).send(msg.capture());
        assertThat(msg.getValue().getTo()).containsExactly("eng@example.com");
        assertThat(msg.getValue().getFrom()).isEqualTo("no-reply@orvix.example");
        assertThat(msg.getValue().getText()).contains("https://x/reset?token=t");
        assertThat(sender.isDeliveryConfigured()).isTrue();
    }

    @Test
    void deliveryFailureDoesNotPropagate() {
        JavaMailSender mail = mock(JavaMailSender.class);
        doThrow(new MailSendException("down")).when(mail).send(any(SimpleMailMessage.class));
        AuthEmailSender sender = new AuthEmailSender(provider(mail), "no-reply@orvix.example", false);

        assertThatCode(() -> sender.send(UUID.randomUUID(), "eng@example.com", "s", "b", "l")).doesNotThrowAnyException();
    }

    @Test
    void withoutSmtpNothingIsSentAndDeliveryIsReportedUnconfigured() {
        AuthEmailSender sender = new AuthEmailSender(provider(null), "no-reply@localhost", false);
        assertThat(sender.isDeliveryConfigured()).isFalse();
        assertThatCode(() -> sender.send(UUID.randomUUID(), "eng@example.com", "s", "b", "l")).doesNotThrowAnyException();
    }
}

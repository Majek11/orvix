package com.orvix.api.identity.service;

import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessagePreparator;
import org.mockito.ArgumentCaptor;

import java.io.ByteArrayOutputStream;
import java.util.Properties;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class AuthEmailSenderTest {

    private static final OrvixEmail RESET = OrvixEmail.builder("Reset your Orvix password")
            .heading("Reset your password")
            .paragraph("Choose a new one.")
            .action("Choose a new password", "https://x/reset?token=t")
            .build();

    private static ObjectProvider<JavaMailSender> provider(JavaMailSender sender) {
        StaticListableBeanFactory factory = new StaticListableBeanFactory();
        if (sender != null) {
            factory.addBean("mailSender", sender);
        }
        return factory.getBeanProvider(JavaMailSender.class);
    }

    @Test
    void sendsHtmlWithAPlainTextAlternativeWhenConfigured() throws Exception {
        JavaMailSender mail = mock(JavaMailSender.class);
        AuthEmailSender sender = new AuthEmailSender(provider(mail), "no-reply@orvix.example", false);

        sender.send(UUID.randomUUID(), "eng@example.com", RESET);

        ArgumentCaptor<MimeMessagePreparator> prep = ArgumentCaptor.forClass(MimeMessagePreparator.class);
        verify(mail).send(prep.capture());
        MimeMessage msg = new MimeMessage(Session.getInstance(new Properties()));
        prep.getValue().prepare(msg);
        msg.saveChanges();
        ByteArrayOutputStream raw = new ByteArrayOutputStream();
        msg.writeTo(raw);
        String wire = raw.toString();

        assertThat(msg.getAllRecipients()[0].toString()).isEqualTo("eng@example.com");
        assertThat(msg.getFrom()[0].toString()).isEqualTo("no-reply@orvix.example");
        assertThat(msg.getSubject()).isEqualTo("Reset your Orvix password");
        assertThat(wire).contains("multipart/alternative").contains("text/plain").contains("text/html");
        assertThat(sender.isDeliveryConfigured()).isTrue();
    }

    @Test
    void deliveryFailureDoesNotPropagate() {
        JavaMailSender mail = mock(JavaMailSender.class);
        doThrow(new MailSendException("down")).when(mail).send(any(MimeMessagePreparator.class));
        AuthEmailSender sender = new AuthEmailSender(provider(mail), "no-reply@orvix.example", false);

        assertThatCode(() -> sender.send(UUID.randomUUID(), "eng@example.com", RESET)).doesNotThrowAnyException();
    }

    @Test
    void withoutSmtpNothingIsSentAndDeliveryIsReportedUnconfigured() {
        AuthEmailSender sender = new AuthEmailSender(provider(null), "no-reply@localhost", false);
        assertThat(sender.isDeliveryConfigured()).isFalse();
        assertThatCode(() -> sender.send(UUID.randomUUID(), "eng@example.com", RESET)).doesNotThrowAnyException();
    }
}

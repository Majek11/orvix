package com.orvix.api.identity.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Delivers auth emails (verification, password reset).
 *
 * <p>When SMTP is configured ({@code spring.mail.host}), mail is sent through it. Otherwise the link
 * is only written to the log when {@code app.mail.log-links=true} (local development). Production
 * sets it to false: a password-reset link is a bearer credential and must never land in log storage.
 */
@Component
public class AuthEmailSender {

    private static final Logger log = LoggerFactory.getLogger(AuthEmailSender.class);

    private final ObjectProvider<JavaMailSender> mailSender;
    private final String from;
    private final boolean logLinks;

    public AuthEmailSender(ObjectProvider<JavaMailSender> mailSender,
                           @Value("${app.mail.from:no-reply@localhost}") String from,
                           @Value("${app.mail.log-links:true}") boolean logLinks) {
        this.mailSender = mailSender;
        this.from = from;
        this.logLinks = logLinks;
    }

    public boolean isDeliveryConfigured() {
        return mailSender.getIfAvailable() != null;
    }

    public void send(UUID userId, String to, String subject, String body, String link) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender != null) {
            try {
                SimpleMailMessage message = new SimpleMailMessage();
                message.setFrom(from);
                message.setTo(to);
                message.setSubject(subject);
                message.setText(body);
                sender.send(message);
                log.info("Auth email '{}' sent to user [{}]", subject, userId);
            } catch (MailException e) {
                // Never fail the user's request on delivery problems; never log the link.
                log.warn("Auth email '{}' delivery failed for user [{}]: {}", subject, userId, e.getClass().getSimpleName());
            }
            return;
        }

        if (logLinks) {
            log.info("=================================================");
            log.info("{} FOR USER [{}] ({})", subject.toUpperCase(), userId, to);
            log.info("LINK: {}", link);
            log.info("=================================================");
        } else {
            log.warn("Auth email '{}' for user [{}] NOT delivered: no mail provider configured (spring.mail.host).", subject, userId);
        }
    }
}

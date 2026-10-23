package com.orvix.api.identity.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.mail.javamail.MimeMessagePreparator;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Delivers Orvix emails (verification, password reset, review notifications) as branded HTML with a
 * plain-text alternative; see {@link OrvixEmail}.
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

    public void send(UUID userId, String to, OrvixEmail email) {
        JavaMailSender sender = mailSender.getIfAvailable();
        if (sender != null) {
            try {
                sender.send(message(from, to, email));
                log.info("Auth email '{}' sent to user [{}]", email.subject(), userId);
            } catch (MailException e) {
                // Never fail the user's request on delivery problems; never log the link.
                log.warn("Auth email '{}' delivery failed for user [{}]: {}", email.subject(), userId, e.getClass().getSimpleName());
            }
            return;
        }

        if (logLinks) {
            log.info("=================================================");
            log.info("{} FOR USER [{}] ({})", email.subject().toUpperCase(), userId, to);
            log.info("LINK: {}", email.actionUrl());
            log.info("=================================================");
        } else {
            log.warn("Auth email '{}' for user [{}] NOT delivered: no mail provider configured (spring.mail.host).", email.subject(), userId);
        }
    }

    /** A multipart/alternative message: plain text first, HTML preferred by clients that render it. */
    public static MimeMessagePreparator message(String from, String to, OrvixEmail email) {
        return mime -> {
            MimeMessageHelper helper = new MimeMessageHelper(mime, MimeMessageHelper.MULTIPART_MODE_MIXED_RELATED, "UTF-8");
            helper.setFrom(from);
            helper.setTo(to);
            helper.setSubject(email.subject());
            helper.setText(email.text(), email.html());
        };
    }
}

package com.orvix.api.identity.service;

import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.io.IOException;
import java.net.ServerSocket;
import java.net.Socket;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * An SMTP server that accepts the connection and then never answers (what a blocked or overloaded
 * provider looks like) must not hold the request: signup once waited 146 seconds on Render.
 */
@SpringBootTest
@Testcontainers
class AuthEmailTimeoutIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    private static final ServerSocket SILENT_SMTP;
    private static final List<Socket> ACCEPTED = new ArrayList<>();

    static {
        try {
            SILENT_SMTP = new ServerSocket(0);
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
        Thread acceptor = new Thread(() -> {
            while (!SILENT_SMTP.isClosed()) {
                try {
                    ACCEPTED.add(SILENT_SMTP.accept()); // accept, never send the 220 greeting
                } catch (IOException ignored) {
                    return;
                }
            }
        });
        acceptor.setDaemon(true);
        acceptor.start();
    }

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
        registry.add("spring.mail.host", () -> "127.0.0.1");
        registry.add("spring.mail.port", SILENT_SMTP::getLocalPort);
    }

    @AfterAll
    static void closeServer() throws IOException {
        SILENT_SMTP.close();
        for (Socket s : ACCEPTED) s.close();
    }

    @Autowired private AuthEmailSender sender;
    @Autowired private JavaMailSenderImpl mailSender;

    @Test
    void mailClientHasTimeoutsConfigured() {
        assertThat(mailSender.getJavaMailProperties())
                .containsEntry("mail.smtp.connectiontimeout", "10000")
                .containsEntry("mail.smtp.timeout", "10000")
                .containsEntry("mail.smtp.writetimeout", "10000");
    }

    @Test
    void anUnresponsiveMailServerCostsSecondsNotMinutes() {
        OrvixEmail email = OrvixEmail.builder("Verify your Orvix email").paragraph("Hi.").build();

        long start = System.nanoTime();
        sender.send(UUID.randomUUID(), "eng@example.com", email); // logs the failure, never throws
        Duration took = Duration.ofNanos(System.nanoTime() - start);

        assertThat(took).isGreaterThan(Duration.ofSeconds(8)).isLessThan(Duration.ofSeconds(20));
    }
}

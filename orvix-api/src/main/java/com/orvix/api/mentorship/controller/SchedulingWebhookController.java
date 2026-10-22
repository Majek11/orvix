package com.orvix.api.mentorship.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.ops.IntegrationSignals;
import com.orvix.api.mentorship.dto.CalendlyWebhookPayload;
import com.orvix.api.mentorship.service.BookedSessionService;
import com.orvix.api.mentorship.service.CalendlyWebhookVerifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * Calendly webhook. Unauthenticated by Spring Security (Calendly cannot send a JWT), so every
 * request must carry a valid {@code Calendly-Webhook-Signature} over the raw body.
 */
@RestController
@RequestMapping("/api/v1/integrations/scheduling")
public class SchedulingWebhookController {

    private static final Logger log = LoggerFactory.getLogger(SchedulingWebhookController.class);

    private final BookedSessionService bookedSessionService;
    private final CalendlyWebhookVerifier verifier;
    private final ObjectMapper objectMapper;
    private final IntegrationSignals signals;

    public SchedulingWebhookController(BookedSessionService bookedSessionService,
                                       CalendlyWebhookVerifier verifier,
                                       ObjectMapper objectMapper,
                                       IntegrationSignals signals) {
        this.bookedSessionService = bookedSessionService;
        this.verifier = verifier;
        this.objectMapper = objectMapper;
        this.signals = signals;
    }

    @PostMapping("/webhook")
    public ResponseEntity<Void> handleWebhook(@RequestBody String rawBody,
                                              @RequestHeader(value = "Calendly-Webhook-Signature", required = false) String signature) {
        if (!verifier.isConfigured()) {
            log.warn("Scheduling webhook rejected: no Calendly signing key is configured (orvix.scheduling.calendly.signing-key).");
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
        }
        if (!verifier.verify(rawBody, signature)) {
            if (signature != null && !signature.isBlank()) signals.rejected(IntegrationSignals.Source.CALENDLY_WEBHOOK);
            log.warn("Scheduling webhook rejected: invalid or stale signature.");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        signals.accepted(IntegrationSignals.Source.CALENDLY_WEBHOOK);

        CalendlyWebhookPayload payload;
        try {
            payload = objectMapper.readValue(rawBody, CalendlyWebhookPayload.class);
        } catch (Exception e) {
            log.warn("Scheduling webhook rejected: unreadable payload.");
            return ResponseEntity.badRequest().build();
        }

        log.info("Received scheduling webhook event: {}", payload.event());
        bookedSessionService.processWebhookBooking(payload);
        return ResponseEntity.ok().build();
    }
}

package com.orvix.api.mentorship.controller;

import com.orvix.api.mentorship.dto.CalendlyWebhookPayload;
import com.orvix.api.mentorship.service.BookedSessionService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/integrations/scheduling")
public class SchedulingWebhookController {

    private static final Logger log = LoggerFactory.getLogger(SchedulingWebhookController.class);

    private final BookedSessionService bookedSessionService;

    public SchedulingWebhookController(BookedSessionService bookedSessionService) {
        this.bookedSessionService = bookedSessionService;
    }

    @PostMapping("/webhook")
    public ResponseEntity<Void> handleWebhook(@RequestBody CalendlyWebhookPayload payload,
                                              @RequestHeader(value = "X-Calendly-Hook-Secret", required = false) String hookSecret) {
        log.info("Received scheduling webhook event: {}", payload != null ? payload.event() : "unknown");
        try {
            bookedSessionService.processWebhookBooking(payload);
        } catch (Exception e) {
            log.error("Error processing scheduling webhook", e);
        }
        return ResponseEntity.ok().build();
    }
}

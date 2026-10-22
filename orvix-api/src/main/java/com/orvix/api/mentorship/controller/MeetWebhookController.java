package com.orvix.api.mentorship.controller;

import com.orvix.api.mentorship.service.MeetProviderException;
import com.orvix.api.ops.IntegrationSignals;
import com.orvix.api.mentorship.service.OrvixMeetService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

/**
 * LiveKit webhook receiver. Unauthenticated by Spring Security (LiveKit cannot send a user JWT);
 * every request must carry LiveKit's signed Authorization header, which is checked against the
 * API secret and the SHA-256 of the raw body.
 */
@RestController
@RequestMapping("/api/v1/meet/livekit")
public class MeetWebhookController {

    private static final Logger log = LoggerFactory.getLogger(MeetWebhookController.class);

    private final OrvixMeetService meetService;
    private final IntegrationSignals signals;

    public MeetWebhookController(OrvixMeetService meetService, IntegrationSignals signals) {
        this.meetService = meetService;
        this.signals = signals;
    }

    @PostMapping(value = "/webhook", consumes = {"application/webhook+json", "application/json"})
    public ResponseEntity<Void> receive(@RequestBody String body,
                                        @RequestHeader(value = "Authorization", required = false) String authorization) {
        try {
            meetService.handleProviderWebhook(body, authorization);
            signals.accepted(IntegrationSignals.Source.LIVEKIT_WEBHOOK);
            return ResponseEntity.ok().build();
        } catch (SecurityException e) {
            // Only a signed request with the wrong signature points at a misconfiguration; unsigned ones are noise.
            if (authorization != null && !authorization.isBlank()) signals.rejected(IntegrationSignals.Source.LIVEKIT_WEBHOOK);
            log.warn("[Meet] Rejected LiveKit webhook: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        } catch (MeetProviderException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
        }
    }
}

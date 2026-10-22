package com.orvix.api.github.controller;

import com.orvix.api.github.service.GitHubWebhookService;
import com.orvix.api.ops.IntegrationSignals;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/github")
public class GitHubWebhookController {

    private final GitHubWebhookService webhookService;
    private final IntegrationSignals signals;

    public GitHubWebhookController(GitHubWebhookService webhookService, IntegrationSignals signals) {
        this.webhookService = webhookService;
        this.signals = signals;
    }

    @PostMapping("/webhook")
    public ResponseEntity<String> handleWebhook(
            @RequestHeader(value = "X-Hub-Signature-256", required = false) String signatureHeader,
            @RequestHeader(value = "X-GitHub-Delivery", required = false) String deliveryId,
            @RequestHeader(value = "X-GitHub-Event", required = false) String eventType,
            @RequestBody String rawPayload) {

        if (!webhookService.verifySignature(rawPayload, signatureHeader)) {
            // Only a signed request with the wrong signature points at a misconfiguration; unsigned ones are noise.
            if (signatureHeader != null && !signatureHeader.isBlank()) signals.rejected(IntegrationSignals.Source.GITHUB_WEBHOOK);
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body("Invalid HMAC signature");
        }

        signals.accepted(IntegrationSignals.Source.GITHUB_WEBHOOK);
        boolean success = webhookService.processWebhook(deliveryId, eventType, rawPayload);
        if (success) {
            return ResponseEntity.ok("Webhook processed successfully");
        } else {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body("Failed to process webhook");
        }
    }
}

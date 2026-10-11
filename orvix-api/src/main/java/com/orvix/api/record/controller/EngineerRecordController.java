package com.orvix.api.record.controller;

import com.orvix.api.record.dto.EngineerRecordResponse;
import com.orvix.api.record.service.EngineerRecordService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/engineer/record")
public class EngineerRecordController {

    private static final Logger log = LoggerFactory.getLogger(EngineerRecordController.class);

    private final EngineerRecordService recordService;

    public EngineerRecordController(EngineerRecordService recordService) {
        this.recordService = recordService;
    }

    private UUID getUserId() {
        return UUID.fromString((String) SecurityContextHolder.getContext().getAuthentication().getPrincipal());
    }

    @GetMapping
    public ResponseEntity<?> getRecord() {
        try {
            return ResponseEntity.ok(recordService.getRecord(getUserId()));
        } catch (Exception e) {
            log.error("[EngineerRecord] Failed to load record: {} - {}", e.getClass().getSimpleName(), e.getMessage(), e);
            return ResponseEntity.internalServerError()
                    .body(Map.of("error", e.getClass().getSimpleName(), "message", e.getMessage() != null ? e.getMessage() : "null"));
        }
    }

    @PostMapping("/evidence/{evidenceId:[0-9a-fA-F-]{36}}/feature")
    public Map<String, String> featureEvidence(
            @PathVariable UUID evidenceId,
            @RequestBody(required = false) Map<String, String> body) {
        String note = body != null ? body.get("note") : null;
        recordService.featureEvidence(getUserId(), evidenceId, note);
        return Map.of("status", "featured");
    }

    @DeleteMapping("/evidence/{evidenceId:[0-9a-fA-F-]{36}}/feature")
    public Map<String, String> unfeatureEvidence(@PathVariable UUID evidenceId) {
        recordService.unfeatureEvidence(getUserId(), evidenceId);
        return Map.of("status", "unfeatured");
    }
}

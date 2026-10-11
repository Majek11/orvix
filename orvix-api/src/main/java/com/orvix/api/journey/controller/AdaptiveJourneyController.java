package com.orvix.api.journey.controller;

import com.orvix.api.journey.dto.AdaptiveJourneyResponse;
import com.orvix.api.journey.dto.NextExperienceResponse;
import com.orvix.api.journey.service.AdaptiveJourneyService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

/**
 * Adaptive Engineering Journey API.
 *
 * GET  /api/v1/engineer/journey             — full dashboard
 * GET  /api/v1/engineer/journey/next        — next experience card (slim)
 * POST /api/v1/engineer/journey/recommendation/{id}/start
 * POST /api/v1/engineer/journey/recommendation/{id}/skip
 * POST /api/v1/engineer/journey/recommendation/{id}/feedback
 */
@RestController
@RequestMapping("/api/v1/engineer/journey")
public class AdaptiveJourneyController {

    private final AdaptiveJourneyService journeyService;

    public AdaptiveJourneyController(AdaptiveJourneyService journeyService) {
        this.journeyService = journeyService;
    }

    private UUID getUserId() {
        return UUID.fromString((String) SecurityContextHolder.getContext().getAuthentication().getPrincipal());
    }

    /** Full adaptive journey dashboard. */
    @GetMapping
    public ResponseEntity<AdaptiveJourneyResponse> getJourney() {
        return ResponseEntity.ok(journeyService.getJourney(getUserId()));
    }

    /** Slim next-experience response for the record page card. */
    @GetMapping("/next")
    public ResponseEntity<NextExperienceResponse> getNext() {
        return journeyService.getNextExperience(getUserId())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.noContent().build());
    }

    /** Engineer starts a recommended experience. */
    @PostMapping("/recommendation/{id}/start")
    public ResponseEntity<Void> start(@PathVariable UUID id) {
        journeyService.markStarted(getUserId(), id);
        return ResponseEntity.ok().build();
    }

    /**
     * Engineer skips the recommendation.
     * Skipping is never penalised — it simply surfaces the next best fit.
     */
    @PostMapping("/recommendation/{id}/skip")
    public ResponseEntity<Void> skip(@PathVariable UUID id) {
        journeyService.skipRecommendation(getUserId(), id);
        return ResponseEntity.ok().build();
    }

    /**
     * Lightweight feedback signal.
     * Body: { "signal": "USEFUL" | "TOO_EASY" | "TOO_DIFFICULT" | "NOT_RELEVANT" }
     */
    @PostMapping("/recommendation/{id}/feedback")
    public ResponseEntity<Void> feedback(@PathVariable UUID id,
                                          @RequestBody Map<String, String> body) {
        String signal = body.getOrDefault("signal", "USEFUL");
        journeyService.submitFeedback(getUserId(), id, signal);
        return ResponseEntity.ok().build();
    }
}

package com.orvix.api.outcome.controller;

import com.orvix.api.outcome.dto.OutcomeResponse;
import com.orvix.api.outcome.dto.SubmitReflectionRequest;
import com.orvix.api.outcome.service.OutcomeService;
import jakarta.validation.Valid;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/outcomes")
public class OutcomeController {

    private final OutcomeService outcomeService;

    public OutcomeController(OutcomeService outcomeService) {
        this.outcomeService = outcomeService;
    }

    private UUID getUserId() {
        return UUID.fromString((String) SecurityContextHolder.getContext()
                .getAuthentication().getPrincipal());
    }

    @GetMapping
    public List<OutcomeResponse> getMyOutcomes() {
        return outcomeService.getMyOutcomes(getUserId());
    }

    @GetMapping("/team/{teamId:[0-9a-fA-F-]{36}}")
    public List<OutcomeResponse> getTeamOutcomes(@PathVariable UUID teamId) {
        return outcomeService.getTeamOutcomes(getUserId(), teamId);
    }

    @GetMapping("/company/{companyId:[0-9a-fA-F-]{36}}")
    public List<OutcomeResponse> getCompanyOutcomes(@PathVariable UUID companyId) {
        return outcomeService.getCompanyOutcomes(getUserId(), companyId);
    }

    @GetMapping("/{id:[0-9a-fA-F-]{36}}")
    public OutcomeResponse getOutcome(@PathVariable UUID id) {
        return outcomeService.getOutcome(getUserId(), id);
    }

    @PostMapping("/{id:[0-9a-fA-F-]{36}}/reflection")
    public OutcomeResponse submitReflection(
            @PathVariable UUID id,
            @Valid @RequestBody SubmitReflectionRequest req) {
        return outcomeService.submitReflection(getUserId(), id, req);
    }

    @PostMapping("/{id:[0-9a-fA-F-]{36}}/follow-up")
    public OutcomeResponse submitFollowUp(
            @PathVariable UUID id,
            @Valid @RequestBody com.orvix.api.outcome.dto.SubmitFollowUpRequest req) {
        return outcomeService.submitFollowUp(getUserId(), id, req);
    }
}

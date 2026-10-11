package com.orvix.api.decision.controller;

import com.orvix.api.decision.dto.*;
import com.orvix.api.decision.service.DecisionService;
import jakarta.validation.Valid;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/decisions")
public class DecisionController {

    private final DecisionService decisionService;

    public DecisionController(DecisionService decisionService) {
        this.decisionService = decisionService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    // --- SCENARIOS ---

    @GetMapping("/scenarios")
    public List<DecisionScenarioResponse> getScenarios(
            @RequestParam(required = false) UUID companyId) {
        return decisionService.getScenarios(getUserId(), companyId);
    }

    @GetMapping("/scenarios/{scenarioId:[0-9a-fA-F-]{36}}")
    public DecisionScenarioResponse getScenario(@PathVariable UUID scenarioId) {
        return decisionService.getScenario(getUserId(), scenarioId);
    }

    // --- MY DECISIONS ---

    @GetMapping
    public List<ArchitectureDecisionResponse> getMyDecisions() {
        return decisionService.getMyDecisions(getUserId());
    }

    @GetMapping("/{id:[0-9a-fA-F-]{36}}")
    public ArchitectureDecisionResponse getDecision(@PathVariable UUID id) {
        return decisionService.getDecision(getUserId(), id);
    }

    @GetMapping("/scenario/{scenarioId:[0-9a-fA-F-]{36}}/my")
    public ArchitectureDecisionResponse getMyDecisionForScenario(@PathVariable UUID scenarioId) {
        return decisionService.getDecisionForScenario(getUserId(), scenarioId);
    }

    // --- TEAM DECISIONS ---

    @GetMapping("/team/{teamId:[0-9a-fA-F-]{36}}")
    public List<ArchitectureDecisionResponse> getTeamDecisions(@PathVariable UUID teamId) {
        return decisionService.getTeamDecisions(getUserId(), teamId);
    }

    // --- ADR LIFECYCLE ---

    @PostMapping("/scenario/{scenarioId:[0-9a-fA-F-]{36}}/propose")
    public ArchitectureDecisionResponse proposeDecision(
            @PathVariable UUID scenarioId,
            @Valid @RequestBody ProposeDecisionRequest req) {
        return decisionService.proposeDecision(getUserId(), scenarioId, req);
    }

    @PostMapping("/{id:[0-9a-fA-F-]{36}}/submit")
    public ArchitectureDecisionResponse submitForReview(@PathVariable UUID id) {
        return decisionService.submitForReview(getUserId(), id);
    }

    @PostMapping("/{id:[0-9a-fA-F-]{36}}/review")
    public ArchitectureDecisionResponse reviewDecision(
            @PathVariable UUID id,
            @Valid @RequestBody ReviewDecisionRequest req) {
        return decisionService.reviewDecision(getUserId(), id, req);
    }

    @PostMapping("/{id:[0-9a-fA-F-]{36}}/accept")
    public ArchitectureDecisionResponse acceptDecision(@PathVariable UUID id) {
        return decisionService.acceptDecision(getUserId(), id);
    }

    @PostMapping("/{id:[0-9a-fA-F-]{36}}/reject")
    public ArchitectureDecisionResponse rejectDecision(
            @PathVariable UUID id,
            @RequestBody(required = false) java.util.Map<String, String> body) {
        String reason = body != null ? body.get("reason") : null;
        return decisionService.rejectDecision(getUserId(), id, reason);
    }

    @PostMapping("/{id:[0-9a-fA-F-]{36}}/supersede")
    public ArchitectureDecisionResponse supersedeDecision(
            @PathVariable UUID id,
            @Valid @RequestBody SupersedeDecisionRequest req) {
        return decisionService.supersedeDecision(getUserId(), id, req);
    }
}

package com.orvix.api.simulation.contribution.controller;

import com.orvix.api.simulation.contribution.dto.PullRequestResponse;
import com.orvix.api.simulation.contribution.dto.SubmitContributionRequest;
import com.orvix.api.simulation.contribution.service.ContributionService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/journey/contributions")
public class ContributionController {

    private final ContributionService contributionService;

    public ContributionController(ContributionService contributionService) {
        this.contributionService = contributionService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public PullRequestResponse submitContribution(@RequestBody SubmitContributionRequest request) {
        return contributionService.submitContribution(getUserId(), request);
    }

    @GetMapping
    public ResponseEntity<PullRequestResponse> getContribution() {
        return contributionService.getPullRequestForUser(getUserId())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.noContent().build());
    }
}

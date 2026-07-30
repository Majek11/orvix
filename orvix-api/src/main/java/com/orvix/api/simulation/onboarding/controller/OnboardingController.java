package com.orvix.api.simulation.onboarding.controller;

import com.orvix.api.simulation.onboarding.dto.OnboardingRequest;
import com.orvix.api.simulation.onboarding.dto.OnboardingResultResponse;
import com.orvix.api.simulation.onboarding.service.OnboardingService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/journey/onboarding")
public class OnboardingController {

    private final OnboardingService onboardingService;

    public OnboardingController(OnboardingService onboardingService) {
        this.onboardingService = onboardingService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OnboardingResultResponse processOnboarding(@RequestBody OnboardingRequest request) {
        return onboardingService.processOnboarding(getUserId(), request);
    }
    
    @GetMapping("/status")
    public Map<String, Boolean> getStatus() {
        return Map.of("completed", onboardingService.hasCompletedOnboarding(getUserId()));
    }
}

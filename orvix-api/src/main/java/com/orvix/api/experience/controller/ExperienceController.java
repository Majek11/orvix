package com.orvix.api.experience.controller;

import com.orvix.api.experience.dto.ExperienceDetailsResponse;
import com.orvix.api.experience.dto.ExperienceSummaryResponse;
import com.orvix.api.experience.dto.SubmitReflectionRequest;
import com.orvix.api.experience.service.ExperienceService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/experiences")
public class ExperienceController {

    private final ExperienceService experienceService;

    public ExperienceController(ExperienceService experienceService) {
        this.experienceService = experienceService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping
    public List<ExperienceSummaryResponse> getExperiences() {
        return experienceService.getExperiences(getUserId());
    }

    @GetMapping("/{id}")
    public ExperienceDetailsResponse getExperienceDetails(@PathVariable UUID id) {
        return experienceService.getExperienceDetails(getUserId(), id);
    }

    @PostMapping("/{id}/submissions")
    @ResponseStatus(HttpStatus.CREATED)
    public void submitReflection(@PathVariable UUID id, @RequestBody SubmitReflectionRequest request) {
        experienceService.submitReflection(getUserId(), id, request);
    }
}

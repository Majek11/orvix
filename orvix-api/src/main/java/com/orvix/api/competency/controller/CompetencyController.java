package com.orvix.api.competency.controller;

import com.orvix.api.competency.dto.*;
import com.orvix.api.competency.service.*;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
public class CompetencyController {

    private final CompetencyService competencyService;
    private final ProgressionService progressionService;
    private final WorkRecommendationService recommendationService;

    public CompetencyController(CompetencyService competencyService,
                                ProgressionService progressionService,
                                WorkRecommendationService recommendationService) {
        this.competencyService = competencyService;
        this.progressionService = progressionService;
        this.recommendationService = recommendationService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping({"/api/v1/engineer/competencies", "/api/v1/competencies/profile"})
    public ResponseEntity<EngineerCompetencyProfileResponse> getCompetencyProfile() {
        return ResponseEntity.ok(competencyService.getEngineerProfile(getUserId()));
    }

    @GetMapping({"/api/v1/engineer/progression", "/api/v1/competencies/progression"})
    public ResponseEntity<ProgressionStatusResponse> getProgressionStatus() {
        return ResponseEntity.ok(progressionService.getProgressionStatus(getUserId()));
    }

    @GetMapping({"/api/v1/engineer/development-areas", "/api/v1/competencies/development-areas"})
    public ResponseEntity<DevelopmentAreaResponse> getDevelopmentAreas() {
        return ResponseEntity.ok(competencyService.getDevelopmentAreas(getUserId()));
    }

    @GetMapping({"/api/v1/engineer/recommended-work", "/api/v1/competencies/recommended-work"})
    public ResponseEntity<WorkRecommendationResponse> getRecommendedWork() {
        return ResponseEntity.ok(recommendationService.getRecommendedWork(getUserId()));
    }
}

package com.orvix.api.experience.controller;

import com.orvix.api.experience.service.ExperienceFeedbackService;
import com.orvix.api.experience.service.JourneyProgressService;
import com.orvix.api.experience.service.ResumeJourneyService;
import com.orvix.api.experience.service.ProductAnalyticsService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/journey")
public class JourneyController {

    private final ExperienceFeedbackService feedbackService;
    private final JourneyProgressService journeyProgressService;
    private final ResumeJourneyService resumeJourneyService;
    private final ProductAnalyticsService analyticsService;

    public JourneyController(ExperienceFeedbackService feedbackService,
                             JourneyProgressService journeyProgressService,
                             ResumeJourneyService resumeJourneyService,
                             ProductAnalyticsService analyticsService) {
        this.feedbackService = feedbackService;
        this.journeyProgressService = journeyProgressService;
        this.resumeJourneyService = resumeJourneyService;
        this.analyticsService = analyticsService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @PostMapping("/feedback")
    public ResponseEntity<Void> submitFeedback(@RequestBody FeedbackRequest request) {
        feedbackService.submitFeedback(getUserId(), request.workId(), request.difficulty(), 
                                       request.realism(), request.clarity(), request.notes());
        return ResponseEntity.ok().build();
    }

    @PostMapping("/milestone")
    public ResponseEntity<Void> recordMilestone(@RequestBody MilestoneRequest request) {
        journeyProgressService.recordMilestone(getUserId(), request.milestone(), request.resourceId());
        return ResponseEntity.ok().build();
    }

    @GetMapping("/resume")
    public ResponseEntity<ResumeJourneyService.ResumeState> getResumeState() {
        ResumeJourneyService.ResumeState state = resumeJourneyService.getResumeState(getUserId());
        return ResponseEntity.ok(state);
    }
    
    @PostMapping("/analytics")
    public ResponseEntity<Void> trackAnalytics(@RequestBody AnalyticsRequest request) {
        analyticsService.trackEvent(getUserId(), request.eventType(), request.metadata());
        return ResponseEntity.ok().build();
    }

    public record FeedbackRequest(UUID workId, short difficulty, short realism, short clarity, String notes) {}
    public record MilestoneRequest(String milestone, UUID resourceId) {}
    public record AnalyticsRequest(String eventType, String metadata) {}
}

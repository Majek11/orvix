package com.orvix.api.experience.service;

import com.orvix.api.experience.entity.JourneyMilestone;
import com.orvix.api.experience.repository.JourneyMilestoneRepository;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import org.springframework.stereotype.Service;
import java.util.UUID;
import java.util.List;

@Service
public class ResumeJourneyService {
    private final JourneyMilestoneRepository milestoneRepository;
    private final WorkAssignmentRepository workAssignmentRepository;

    public ResumeJourneyService(JourneyMilestoneRepository milestoneRepository,
                                WorkAssignmentRepository workAssignmentRepository) {
        this.milestoneRepository = milestoneRepository;
        this.workAssignmentRepository = workAssignmentRepository;
    }

    public ResumeState getResumeState(UUID userId) {
        List<JourneyMilestone> milestones = milestoneRepository.findByUserIdOrderByCreatedAtDesc(userId);
        
        if (milestones.isEmpty()) {
            return new ResumeState("signup_completed", "Welcome to Orvix.", "/onboarding", null);
        }

        JourneyMilestone latest = milestones.get(0);
        String step = latest.getMilestone();

        return switch (step) {
            case "signup_completed" -> new ResumeState(step, "Complete your onboarding.", "/onboarding", null);
            case "onboarding_completed" -> new ResumeState(step, "Join your first company.", "/companies", null);
            case "company_joined" -> new ResumeState(step, "Review your first sprint.", "/sprints", null);
            case "sprint_started" -> new ResumeState(step, "Start your engineering work.", "/work", null);
            case "work_opened" -> {
                // Could fetch specific work title here
                yield new ResumeState(step, "Continue working on your current assignment.", "/work/" + latest.getResourceId(), latest.getResourceId());
            }
            case "work_submitted" -> new ResumeState(step, "Review your feedback.", "/reviews", latest.getResourceId());
            case "review_received" -> new ResumeState(step, "Continue your journey.", "/sprints", null);
            default -> new ResumeState("unknown", "Continue your journey.", "/dashboard", null);
        };
    }

    public record ResumeState(String milestone, String description, String url, UUID resourceId) {}
}

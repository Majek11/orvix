package com.orvix.api.experience.service;

import com.orvix.api.experience.entity.JourneyMilestone;
import com.orvix.api.experience.repository.JourneyMilestoneRepository;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.UUID;

@Service
public class JourneyProgressService {
    private final JourneyMilestoneRepository milestoneRepository;
    private final UserRepository userRepository;
    private final ProductAnalyticsService analyticsService;

    public JourneyProgressService(JourneyMilestoneRepository milestoneRepository,
                                  UserRepository userRepository,
                                  ProductAnalyticsService analyticsService) {
        this.milestoneRepository = milestoneRepository;
        this.userRepository = userRepository;
        this.analyticsService = analyticsService;
    }

    @Transactional
    public void recordMilestone(UUID userId, String milestone, UUID resourceId) {
        if (milestoneRepository.findByUserIdAndMilestone(userId, milestone).isEmpty()) {
            User user = userRepository.findById(userId).orElseThrow();
            
            JourneyMilestone newMilestone = new JourneyMilestone();
            newMilestone.setUser(user);
            newMilestone.setMilestone(milestone);
            newMilestone.setResourceId(resourceId);
            
            milestoneRepository.save(newMilestone);
            
            // Also emit an analytics event for the milestone
            analyticsService.trackEvent(userId, milestone, resourceId != null ? "{\"resource_id\": \"" + resourceId + "\"}" : "{}");
        }
    }
}

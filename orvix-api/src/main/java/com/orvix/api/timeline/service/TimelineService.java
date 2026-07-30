package com.orvix.api.timeline.service;

import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.experience.repository.SubmissionRepository;
import com.orvix.api.review.entity.Review;
import com.orvix.api.review.repository.ReviewRepository;
import com.orvix.api.timeline.dto.TimelineResponse;
import com.orvix.api.timeline.entity.TimelineEvent;
import com.orvix.api.timeline.repository.TimelineEventRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class TimelineService {

    private final TimelineEventRepository timelineEventRepository;
    private final ExperienceRepository experienceRepository;
    private final ReviewRepository reviewRepository;
    private final SubmissionRepository submissionRepository;

    public TimelineService(TimelineEventRepository timelineEventRepository,
                           ExperienceRepository experienceRepository,
                           ReviewRepository reviewRepository,
                           SubmissionRepository submissionRepository) {
        this.timelineEventRepository = timelineEventRepository;
        this.experienceRepository = experienceRepository;
        this.reviewRepository = reviewRepository;
        this.submissionRepository = submissionRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordEvent(UUID userId, String eventType, UUID referenceId) {
        TimelineEvent event = new TimelineEvent(
                UUID.randomUUID(),
                userId,
                eventType,
                referenceId,
                LocalDateTime.now()
        );
        timelineEventRepository.save(event);
    }

    @Transactional(readOnly = true)
    public List<TimelineResponse> getUserTimeline(UUID userId) {
        List<TimelineEvent> events = timelineEventRepository.findByUserIdOrderByCreatedAtDesc(userId);
        List<TimelineResponse> responses = new ArrayList<>();

        for (TimelineEvent event : events) {
            String title = "Unknown Activity";
            String description = "";

            if ("SUBMITTED_REFLECTION".equals(event.getEventType())) {
                Experience exp = experienceRepository.findById(event.getReferenceId()).orElse(null);
                if (exp != null) {
                    title = "Scenario Completed: " + exp.getTitle();
                    description = "You submitted your architectural reflection.";
                }
            } else if ("RECEIVED_REVIEW".equals(event.getEventType())) {
                Review rev = reviewRepository.findById(event.getReferenceId()).orElse(null);
                if (rev != null) {
                    Submission sub = submissionRepository.findById(rev.getSubmissionId()).orElse(null);
                    if (sub != null) {
                        Experience exp = experienceRepository.findById(sub.getExperienceId()).orElse(null);
                        if (exp != null) {
                            title = "Peer Review Received";
                            description = "Another engineer provided feedback on your architecture for '" + exp.getTitle() + "'.";
                        }
                    }
                }
            }

            responses.add(new TimelineResponse(
                    event.getId(),
                    event.getEventType(),
                    title,
                    description,
                    event.getCreatedAt()
            ));
        }
        return responses;
    }
}

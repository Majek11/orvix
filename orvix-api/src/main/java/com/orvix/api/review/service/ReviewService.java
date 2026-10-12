package com.orvix.api.review.service;

import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.repository.SubmissionRepository;
import com.orvix.api.review.dto.PendingReviewResponse;
import com.orvix.api.review.dto.ReceivedReviewResponse;
import com.orvix.api.review.dto.SubmitFeedbackRequest;
import com.orvix.api.review.entity.Review;
import com.orvix.api.review.repository.ReviewRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ReviewService {

    private final ReviewRepository reviewRepository;
    private final SubmissionRepository submissionRepository;
    private final ExperienceRepository experienceRepository;
    private final TimelineService timelineService;

    private final org.springframework.context.ApplicationEventPublisher events;

    public ReviewService(ReviewRepository reviewRepository, 
                         SubmissionRepository submissionRepository, 
                         ExperienceRepository experienceRepository,
                         TimelineService timelineService,
                         org.springframework.context.ApplicationEventPublisher events) {
        this.events = events;
        this.reviewRepository = reviewRepository;
        this.submissionRepository = submissionRepository;
        this.experienceRepository = experienceRepository;
        this.timelineService = timelineService;
    }

    @Transactional(readOnly = true)
    public List<PendingReviewResponse> getPendingReviews(UUID reviewerId) {
        // Find all submissions not by this user
        List<Submission> otherSubmissions = submissionRepository.findByUserIdNot(reviewerId);
        
        // Find which ones already have reviews
        List<UUID> submissionIds = otherSubmissions.stream().map(Submission::getId).collect(Collectors.toList());
        List<Review> existingReviews = submissionIds.isEmpty() ? new ArrayList<>() : reviewRepository.findBySubmissionIdIn(submissionIds);
        
        List<UUID> reviewedSubmissionIds = existingReviews.stream()
                .map(Review::getSubmissionId)
                .collect(Collectors.toList());

        // Filter out reviewed ones
        List<Submission> pendingSubmissions = otherSubmissions.stream()
                .filter(s -> !reviewedSubmissionIds.contains(s.getId()))
                .collect(Collectors.toList());

        // Map to response
        List<PendingReviewResponse> responses = new ArrayList<>();
        for (Submission s : pendingSubmissions) {
            Experience exp = experienceRepository.findById(s.getExperienceId()).orElse(null);
            if (exp != null) {
                responses.add(new PendingReviewResponse(
                        s.getId(),
                        exp.getTitle(),
                        exp.getPrompt(),
                        s.getContent(),
                        s.getCreatedAt()
                ));
            }
        }
        return responses;
    }

    @Transactional(readOnly = true)
    public List<ReceivedReviewResponse> getReceivedReviews(UUID userId) {
        List<Submission> mySubmissions = submissionRepository.findByUserId(userId);
        List<UUID> mySubmissionIds = mySubmissions.stream().map(Submission::getId).collect(Collectors.toList());
        
        List<Review> myReviews = mySubmissionIds.isEmpty() ? new ArrayList<>() : reviewRepository.findBySubmissionIdIn(mySubmissionIds);
        
        Map<UUID, Submission> submissionMap = mySubmissions.stream()
                .collect(Collectors.toMap(Submission::getId, s -> s));

        List<ReceivedReviewResponse> responses = new ArrayList<>();
        for (Review r : myReviews) {
            Submission s = submissionMap.get(r.getSubmissionId());
            Experience exp = experienceRepository.findById(s.getExperienceId()).orElse(null);
            if (exp != null) {
                responses.add(new ReceivedReviewResponse(
                        r.getId(),
                        exp.getTitle(),
                        s.getContent(),
                        r.getFeedback(),
                        r.getCreatedAt()
                ));
            }
        }
        return responses;
    }

    @Transactional
    public void submitFeedback(UUID reviewerId, UUID submissionId, SubmitFeedbackRequest request) {
        Submission submission = submissionRepository.findById(submissionId)
                .orElseThrow(() -> new RuntimeException("Submission not found"));

        if (submission.getUserId().equals(reviewerId)) {
            throw new RuntimeException("Cannot review your own submission");
        }

        // Just checking if any review exists, simple rule: 1 review per submission for now
        List<Review> existing = reviewRepository.findBySubmissionId(submissionId);
        if (!existing.isEmpty()) {
            throw new RuntimeException("Submission already reviewed");
        }

        Review review = new Review(
                UUID.randomUUID(),
                submissionId,
                reviewerId,
                request.feedback(),
                LocalDateTime.now()
        );
        reviewRepository.save(review);
        timelineService.recordEvent(submission.getUserId(), "RECEIVED_REVIEW", review.getId());

        String experienceTitle = experienceRepository.findById(submission.getExperienceId())
                .map(e -> e.getTitle()).orElse("your scenario");
        events.publishEvent(new com.orvix.api.notification.ReviewNotificationEvent(
                submission.getUserId(), "You have feedback on " + experienceTitle,
                "Another engineer reviewed your submission for " + experienceTitle + ".",
                request.feedback(), "/reviews"));
    }
}

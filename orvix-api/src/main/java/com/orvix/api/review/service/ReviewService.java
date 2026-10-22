package com.orvix.api.review.service;

import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.repository.SubmissionRepository;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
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
    private final UserRepository userRepository;

    /** Longest review text accepted (the notification email quotes it). */
    static final int MAX_FEEDBACK_LENGTH = 5000;

    public ReviewService(ReviewRepository reviewRepository,
                         SubmissionRepository submissionRepository,
                         ExperienceRepository experienceRepository,
                         TimelineService timelineService,
                         org.springframework.context.ApplicationEventPublisher events,
                         UserRepository userRepository) {
        this.events = events;
        this.userRepository = userRepository;
        this.reviewRepository = reviewRepository;
        this.submissionRepository = submissionRepository;
        this.experienceRepository = experienceRepository;
        this.timelineService = timelineService;
    }

    /**
     * Review policy (SECURITY_AUDIT F5, decided 2026-10-18): submission bodies are private to their
     * author. Only reviewer-class users (REVIEWER, FACILITATOR, ADMIN by <b>DB role</b>) may list
     * unreviewed submissions or review them; engineers only see feedback on their own work
     * ({@link #getReceivedReviews}). This matches the engineering-review path.
     */
    private void requireReviewerRole(UUID userId) {
        User user = userRepository.findById(userId).orElse(null);
        boolean reviewer = user != null && (user.getRole() == Role.REVIEWER
                || user.getRole() == Role.FACILITATOR || user.getRole() == Role.ADMIN);
        if (!reviewer) {
            throw new AccessDeniedException("Only reviewers can see or review other engineers' submissions.");
        }
    }

    @Transactional(readOnly = true)
    public PendingReviewResponse getPendingReview(UUID reviewerId, UUID submissionId) {
        requireReviewerRole(reviewerId);
        Submission s = submissionRepository.findById(submissionId)
                .orElseThrow(() -> new IllegalArgumentException("Submission not found."));
        if (s.getUserId().equals(reviewerId) || !reviewRepository.findBySubmissionId(submissionId).isEmpty()) {
            throw new IllegalArgumentException("Submission not found or already reviewed.");
        }
        Experience exp = experienceRepository.findById(s.getExperienceId())
                .orElseThrow(() -> new IllegalArgumentException("Submission not found."));
        return new PendingReviewResponse(s.getId(), exp.getTitle(), exp.getPrompt(), s.getContent(), s.getCreatedAt());
    }

    @Transactional(readOnly = true)
    public List<PendingReviewResponse> getPendingReviews(UUID reviewerId) {
        requireReviewerRole(reviewerId);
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
        requireReviewerRole(reviewerId);
        String feedback = request != null && request.feedback() != null ? request.feedback().trim() : "";
        if (feedback.isEmpty()) {
            throw new IllegalArgumentException("Feedback cannot be empty.");
        }
        if (feedback.length() > MAX_FEEDBACK_LENGTH) {
            throw new IllegalArgumentException("Feedback must be at most " + MAX_FEEDBACK_LENGTH + " characters.");
        }

        Submission submission = submissionRepository.findById(submissionId)
                .orElseThrow(() -> new IllegalArgumentException("Submission not found."));

        if (submission.getUserId().equals(reviewerId)) {
            throw new IllegalArgumentException("You cannot review your own submission.");
        }

        // One review per submission (also enforced by a DB unique index, V32).
        List<Review> existing = reviewRepository.findBySubmissionId(submissionId);
        if (!existing.isEmpty()) {
            throw new IllegalStateException("This submission has already been reviewed.");
        }

        Review review = new Review(
                UUID.randomUUID(),
                submissionId,
                reviewerId,
                feedback,
                LocalDateTime.now()
        );
        reviewRepository.save(review);
        timelineService.recordEvent(submission.getUserId(), "RECEIVED_REVIEW", review.getId());

        String experienceTitle = experienceRepository.findById(submission.getExperienceId())
                .map(e -> e.getTitle()).orElse("your scenario");
        events.publishEvent(new com.orvix.api.notification.ReviewNotificationEvent(
                submission.getUserId(), "You have feedback on " + experienceTitle,
                "A reviewer gave feedback on your submission for " + experienceTitle + ".",
                feedback, "/reviews"));
    }
}

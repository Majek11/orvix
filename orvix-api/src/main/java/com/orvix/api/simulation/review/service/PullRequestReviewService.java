package com.orvix.api.simulation.review.service;

import com.orvix.api.simulation.contribution.entity.Contribution;
import com.orvix.api.simulation.contribution.entity.PullRequest;
import com.orvix.api.simulation.contribution.repository.ContributionRepository;
import com.orvix.api.simulation.contribution.repository.PullRequestRepository;
import com.orvix.api.simulation.review.dto.PullRequestReviewResponse;
import com.orvix.api.simulation.review.dto.RevisionRequest;
import com.orvix.api.simulation.review.entity.PullRequestReview;
import com.orvix.api.simulation.review.entity.PullRequestReviewComment;
import com.orvix.api.simulation.review.repository.PullRequestReviewCommentRepository;
import com.orvix.api.simulation.review.repository.PullRequestReviewRepository;
import com.orvix.api.timeline.service.TimelineService;
import com.orvix.api.audit.service.AuditService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class PullRequestReviewService {

    private final PullRequestRepository pullRequestRepository;
    private final ContributionRepository contributionRepository;
    private final PullRequestReviewRepository reviewRepository;
    private final PullRequestReviewCommentRepository commentRepository;
    private final TimelineService timelineService;
    private final AuditService auditService;

    public PullRequestReviewService(PullRequestRepository pullRequestRepository,
                                    ContributionRepository contributionRepository,
                                    PullRequestReviewRepository reviewRepository,
                                    PullRequestReviewCommentRepository commentRepository,
                                    TimelineService timelineService,
                                    AuditService auditService) {
        this.pullRequestRepository = pullRequestRepository;
        this.contributionRepository = contributionRepository;
        this.reviewRepository = reviewRepository;
        this.commentRepository = commentRepository;
        this.timelineService = timelineService;
        this.auditService = auditService;
    }

    @Transactional
    public PullRequestReviewResponse simulateReview(UUID userId, UUID pullRequestId) {
        PullRequest pr = pullRequestRepository.findById(pullRequestId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "PR not found"));

        // Ensure user owns PR
        Contribution contribution = contributionRepository.findById(pr.getContributionId())
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Contribution not found"));
        if (!contribution.getUserId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException("You do not have access to this resource.");
        }

        List<PullRequestReview> existingReviews = reviewRepository.findByPullRequestIdOrderByCreatedAtDesc(pr.getId());
        
        PullRequestReview review;
        if (existingReviews.isEmpty()) {
            // First Review: CHANGES_REQUESTED
            review = new PullRequestReview(
                    UUID.randomUUID(),
                    pr.getId(),
                    "Sarah (Staff Engineer)",
                    "Good start, but there are a few edge cases we need to handle.",
                    "CHANGES_REQUESTED",
                    LocalDateTime.now()
            );
            reviewRepository.save(review);

            commentRepository.save(new PullRequestReviewComment(
                    UUID.randomUUID(),
                    review.getId(),
                    "If the Redis node goes down, how does the system behave? We should fail open for idempotent requests but log an alert.",
                    LocalDateTime.now()
            ));
            commentRepository.save(new PullRequestReviewComment(
                    UUID.randomUUID(),
                    review.getId(),
                    "Please extract the lock TTL into a configuration property instead of hardcoding 24 hours.",
                    LocalDateTime.now()
            ));

            pr.setStatus("CHANGES_REQUESTED");
        } else {
            // Second Review: APPROVED
            review = new PullRequestReview(
                    UUID.randomUUID(),
                    pr.getId(),
                    "Sarah (Staff Engineer)",
                    "Changes look solid. Thanks for addressing the edge cases.",
                    "APPROVED",
                    LocalDateTime.now()
            );
            reviewRepository.save(review);
            pr.setStatus("APPROVED");
        }
        
        pullRequestRepository.save(pr);
        auditService.logEvent(contribution.getUserId(), "Review Submitted", null, null);
        timelineService.recordEvent(userId, "RECEIVED_PR_REVIEW", review.getId());

        return mapToDto(review);
    }

    @Transactional
    public void submitRevision(UUID userId, UUID pullRequestId, RevisionRequest request) {
        PullRequest pr = pullRequestRepository.findById(pullRequestId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "PR not found"));

        Contribution contribution = contributionRepository.findById(pr.getContributionId())
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Contribution not found"));
        
        if (!contribution.getUserId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException("You do not have access to this resource.");
        }

        // Update Contribution with new commit
        contribution = new Contribution(
                contribution.getId(),
                contribution.getAssignmentId(),
                contribution.getUserId(),
                contribution.getRepositoryId(),
                contribution.getBranch(),
                request.commitReference(),
                contribution.getDescription(),
                contribution.getCreatedAt()
        );
        contributionRepository.save(contribution);

        pr.setStatus("IN_REVIEW");
        pullRequestRepository.save(pr);

        timelineService.recordEvent(userId, "SUBMITTED_REVISION", pr.getId());
    }

    @Transactional(readOnly = true)
    public List<PullRequestReviewResponse> getReviews(UUID userId, UUID pullRequestId) {
        PullRequest pr = pullRequestRepository.findById(pullRequestId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "PR not found"));

        Contribution contribution = contributionRepository.findById(pr.getContributionId())
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Contribution not found"));
                
        if (!contribution.getUserId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException("You do not have access to this resource.");
        }

        return reviewRepository.findByPullRequestIdOrderByCreatedAtDesc(pr.getId()).stream()
                .map(this::mapToDto)
                .collect(Collectors.toList());
    }

    private PullRequestReviewResponse mapToDto(PullRequestReview review) {
        List<PullRequestReviewResponse.CommentResponse> comments = commentRepository.findByReviewIdOrderByCreatedAtAsc(review.getId()).stream()
                .map(c -> new PullRequestReviewResponse.CommentResponse(c.getId().toString(), c.getContent()))
                .collect(Collectors.toList());

        return new PullRequestReviewResponse(
                review.getId().toString(),
                review.getReviewer(),
                review.getSummary(),
                review.getDecision(),
                comments
        );
    }
}

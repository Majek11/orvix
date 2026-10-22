package com.orvix.api.review.controller;

import com.orvix.api.review.dto.PendingReviewResponse;
import com.orvix.api.review.dto.ReceivedReviewResponse;
import com.orvix.api.review.dto.SubmitFeedbackRequest;
import com.orvix.api.review.service.ReviewService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/reviews")
public class ReviewController {

    private final ReviewService reviewService;

    public ReviewController(ReviewService reviewService) {
        this.reviewService = reviewService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping("/pending")
    public List<PendingReviewResponse> getPendingReviews() {
        return reviewService.getPendingReviews(getUserId());
    }

    @GetMapping("/pending/{submissionId}")
    public PendingReviewResponse getPendingReview(@PathVariable UUID submissionId) {
        return reviewService.getPendingReview(getUserId(), submissionId);
    }

    @GetMapping("/received")
    public List<ReceivedReviewResponse> getReceivedReviews() {
        return reviewService.getReceivedReviews(getUserId());
    }

    @PostMapping("/submissions/{submissionId}")
    @ResponseStatus(HttpStatus.CREATED)
    public void submitFeedback(@PathVariable UUID submissionId, @RequestBody SubmitFeedbackRequest request) {
        reviewService.submitFeedback(getUserId(), submissionId, request);
    }
}

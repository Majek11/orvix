package com.orvix.api.simulation.review.controller;

import com.orvix.api.simulation.review.dto.PullRequestReviewResponse;
import com.orvix.api.simulation.review.dto.RevisionRequest;
import com.orvix.api.simulation.review.service.PullRequestReviewService;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/journey/pull-requests/{id}")
public class PullRequestReviewController {

    private final PullRequestReviewService reviewService;

    public PullRequestReviewController(PullRequestReviewService reviewService) {
        this.reviewService = reviewService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @PostMapping("/reviews/simulate")
    @ResponseStatus(HttpStatus.CREATED)
    public PullRequestReviewResponse simulateReview(@PathVariable UUID id) {
        return reviewService.simulateReview(getUserId(), id);
    }

    @GetMapping("/reviews")
    public List<PullRequestReviewResponse> getReviews(@PathVariable UUID id) {
        return reviewService.getReviews(getUserId(), id);
    }

    @PostMapping("/revisions")
    @ResponseStatus(HttpStatus.OK)
    public void submitRevision(@PathVariable UUID id, @RequestBody RevisionRequest request) {
        reviewService.submitRevision(getUserId(), id, request);
    }
}

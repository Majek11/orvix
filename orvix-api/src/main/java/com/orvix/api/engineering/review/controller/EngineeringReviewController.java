package com.orvix.api.engineering.review.controller;

import com.orvix.api.engineering.review.dto.*;
import com.orvix.api.engineering.review.service.EngineeringReviewService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/reviews")
public class EngineeringReviewController {

    private final EngineeringReviewService reviewService;

    public EngineeringReviewController(EngineeringReviewService reviewService) {
        this.reviewService = reviewService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping("/queue")
    public ResponseEntity<List<ReviewQueueItemDTO>> getReviewQueue() {
        return ResponseEntity.ok(reviewService.getReviewQueue(getUserId()));
    }

    @PostMapping("/queue/{linkId}/claim")
    public ResponseEntity<Void> claimReview(@PathVariable UUID linkId) {
        reviewService.claimReview(getUserId(), linkId);
        return ResponseEntity.ok().build();
    }

    @PostMapping({"/submissions/{linkId}/reviews", "/engineering-submissions/{linkId}"})
    public ResponseEntity<EngineeringReviewDTO> submitReview(@PathVariable UUID linkId,
                                                             @Valid @RequestBody CreateReviewRequest request) {
        try {
            EngineeringReviewDTO review = reviewService.submitReview(getUserId(), linkId, request);
            return ResponseEntity.status(HttpStatus.CREATED).body(review);
        } catch (Exception e) {
            e.printStackTrace();
            throw e;
        }
    }

    @GetMapping("/assignments/{assignmentId}")
    public ResponseEntity<List<EngineeringReviewDTO>> getReviewHistory(@PathVariable UUID assignmentId) {
        return ResponseEntity.ok(reviewService.getReviewHistoryForAssignment(getUserId(), assignmentId));
    }

    @PostMapping("/assignments/{assignmentId}/resubmit")
    public ResponseEntity<Void> resubmitWork(@PathVariable UUID assignmentId) {
        reviewService.resubmitWorkAfterChanges(getUserId(), assignmentId);
        return ResponseEntity.ok().build();
    }
}

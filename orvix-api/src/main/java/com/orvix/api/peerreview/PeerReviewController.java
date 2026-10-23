package com.orvix.api.peerreview;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** Peer review: the queue and review page for peers, and the author's request, list and ratings. */
@RestController
@RequestMapping("/api/v1/peer-reviews")
public class PeerReviewController {

    private final PeerReviewService service;

    public PeerReviewController(PeerReviewService service) {
        this.service = service;
    }

    @GetMapping("/queue")
    public PeerReviewService.Queue queue(@AuthenticationPrincipal String userId) {
        return service.queue(UUID.fromString(userId));
    }

    @GetMapping("/submissions/{linkId}")
    public PeerReviewService.Submission submission(@AuthenticationPrincipal String userId, @PathVariable UUID linkId) {
        return service.submission(UUID.fromString(userId), linkId);
    }

    @PostMapping("/submissions/{linkId}")
    @ResponseStatus(HttpStatus.CREATED)
    public PeerReviewService.PeerReview submit(@AuthenticationPrincipal String userId, @PathVariable UUID linkId,
                                               @RequestBody PeerReviewService.SubmitRequest request) {
        return service.submit(UUID.fromString(userId), linkId, request);
    }

    @GetMapping("/assignments/{assignmentId}")
    public PeerReviewService.AuthorView forAssignment(@AuthenticationPrincipal String userId, @PathVariable UUID assignmentId) {
        return service.forAssignment(UUID.fromString(userId), assignmentId);
    }

    @PostMapping("/assignments/{assignmentId}/request")
    public PeerReviewService.AuthorView request(@AuthenticationPrincipal String userId, @PathVariable UUID assignmentId) {
        return service.request(UUID.fromString(userId), assignmentId);
    }

    @DeleteMapping("/assignments/{assignmentId}/request")
    public PeerReviewService.AuthorView withdraw(@AuthenticationPrincipal String userId, @PathVariable UUID assignmentId) {
        return service.withdraw(UUID.fromString(userId), assignmentId);
    }

    @PutMapping("/{reviewId}/rating")
    public PeerReviewService.PeerReview rate(@AuthenticationPrincipal String userId, @PathVariable UUID reviewId,
                                             @RequestBody PeerReviewService.RatingRequest request) {
        return service.rate(UUID.fromString(userId), reviewId, request);
    }
}

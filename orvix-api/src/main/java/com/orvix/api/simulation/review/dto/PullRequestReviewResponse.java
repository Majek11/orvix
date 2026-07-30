package com.orvix.api.simulation.review.dto;

import java.util.List;

public record PullRequestReviewResponse(
    String id,
    String reviewer,
    String summary,
    String decision,
    List<CommentResponse> comments
) {
    public record CommentResponse(String id, String content) {}
}

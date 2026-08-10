package com.orvix.api.github.dto;

import com.orvix.api.github.entity.WorkState;
import java.util.UUID;

public record WorkStateResponse(
    UUID assignmentId,
    WorkState workState,
    GitHubRepoDTO connectedRepo,
    String recommendedBranch,
    String gitCheckoutCommand,
    GitHubPRDTO pullRequest
) {
    public record GitHubPRDTO(
        Long githubPrId,
        Integer prNumber,
        String title,
        String description,
        String htmlUrl,
        String sourceBranch,
        String targetBranch,
        String authorUsername,
        String status
    ) {}
}

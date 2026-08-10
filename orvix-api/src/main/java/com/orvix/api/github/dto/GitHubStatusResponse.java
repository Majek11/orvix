package com.orvix.api.github.dto;

import java.time.OffsetDateTime;

public record GitHubStatusResponse(
    boolean connected,
    String githubUsername,
    String avatarUrl,
    String profileUrl,
    OffsetDateTime connectedAt
) {
    public static GitHubStatusResponse disconnected() {
        return new GitHubStatusResponse(false, null, null, null, null);
    }
}

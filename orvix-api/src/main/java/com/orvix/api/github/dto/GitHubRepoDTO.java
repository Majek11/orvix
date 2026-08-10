package com.orvix.api.github.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record GitHubRepoDTO(
    UUID id,
    Long githubRepoId,
    String name,
    String fullName,
    String owner,
    String defaultBranch,
    boolean isPrivate,
    String htmlUrl,
    OffsetDateTime lastActivityAt
) {}

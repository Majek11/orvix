package com.orvix.api.github.dto;

import jakarta.validation.constraints.NotBlank;

public record ConnectRepoRequest(
    @NotBlank(message = "Repository full name is required (e.g. owner/repo)")
    String repoFullName
) {}

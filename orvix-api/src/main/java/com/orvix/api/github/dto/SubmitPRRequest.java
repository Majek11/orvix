package com.orvix.api.github.dto;

import jakarta.validation.constraints.NotBlank;

public record SubmitPRRequest(
    @NotBlank(message = "Pull request URL is required (e.g. https://github.com/owner/repo/pull/42)")
    String prUrl
) {}

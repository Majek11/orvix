package com.orvix.api.simulation.contribution.dto;

public record SubmitContributionRequest(
    String branch,
    String commitReference,
    String pullRequestTitle,
    String pullRequestDescription
) {}

package com.orvix.api.simulation.contribution.dto;

public record PullRequestResponse(
    String id,
    String title,
    String description,
    String branch,
    String commitReference,
    String status
) {}

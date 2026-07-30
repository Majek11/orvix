package com.orvix.api.simulation.review.dto;

public record RevisionRequest(
    String commitReference,
    String notes
) {}

package com.orvix.api.mentorship.dto;

import java.util.UUID;

public record ActionItemRequest(
        String title,
        String description,
        UUID assigneeId,
        String status
) {}

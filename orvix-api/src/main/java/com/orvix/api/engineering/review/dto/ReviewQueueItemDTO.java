package com.orvix.api.engineering.review.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

public record ReviewQueueItemDTO(
    UUID linkId,
    UUID assignmentId,
    String workAssignmentTitle,
    String category,
    String difficulty,
    UUID engineerUserId,
    String engineerName,
    String engineerEmail,
    String companyName,
    String teamName,
    String productName,
    String sprintName,
    String repoFullName,
    Integer prNumber,
    String prTitle,
    String prHtmlUrl,
    String workState,
    Integer iterationNumber,
    OffsetDateTime submittedAt
) {}

package com.orvix.api.record.dto;

import com.orvix.api.competency.dto.*;
import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import java.time.OffsetDateTime;
import java.time.ZonedDateTime;
import java.util.List;
import java.util.UUID;

/**
 * The full Engineering Record — aggregated from existing system data.
 * No duplication — all data is sourced from competency, progression, milestone, and outcome systems.
 */
public record EngineerRecordResponse(
        UUID userId,

        // Engineering Journey
        JourneySection journey,

        // Competencies (reuses existing DTOs)
        List<CompetencyProfileItemDTO> strengths,
        List<CompetencyProfileItemDTO> developmentAreas,
        List<CompetencyProfileItemDTO> allCompetencies,
        int totalEvidenceCount,

        // Recent evidence timeline
        List<EvidenceTimelineItem> recentEvidence,

        // Milestones achieved
        List<MilestoneItem> milestones,

        // Featured/curated evidence
        List<FeaturedEvidenceItem> featuredEvidence,

        // Engineering outcomes summary
        List<OutcomeSummaryItem> outcomes
) {
    public record JourneySection(
            String currentTitle,
            String currentLevelKey,
            String progressNarrative    // "You are developing strong evidence in backend reliability and debugging."
    ) {}

    public record EvidenceTimelineItem(
            UUID evidenceId,
            String competencyKey,
            String competencyName,
            CompetencyAssessmentLevel level,
            String observation,
            String source,
            UUID linkedResourceId,    // reviewId or workAssignmentId — for navigation
            OffsetDateTime createdAt
    ) {}

    public record MilestoneItem(
            UUID id,
            String milestone,
            String label,             // Human-readable label derived from milestone key
            String category,          // DECISION | INCIDENT | PR | EXPERIENCE | COMPETENCY
            UUID resourceId,
            ZonedDateTime achievedAt
    ) {}

    public record FeaturedEvidenceItem(
            UUID id,
            UUID evidenceId,
            String competencyKey,
            String competencyName,
            CompetencyAssessmentLevel level,
            String observation,
            String source,
            String note,
            boolean featured,
            OffsetDateTime createdAt
    ) {}

    public record OutcomeSummaryItem(
            UUID outcomeId,
            UUID decisionId,
            String decisionTitle,
            String overallState,
            String status,
            boolean hasReflection,
            OffsetDateTime revealedAt
    ) {}
}

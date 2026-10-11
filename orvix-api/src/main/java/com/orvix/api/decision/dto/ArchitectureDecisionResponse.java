package com.orvix.api.decision.dto;

import com.orvix.api.decision.entity.ArchitectureDecision;
import com.orvix.api.decision.entity.DecisionAlternative;
import com.orvix.api.decision.entity.DecisionReview;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

public record ArchitectureDecisionResponse(
        UUID id,
        UUID userId,
        UUID scenarioId,
        UUID companyId,
        UUID teamId,
        String title,
        String context,
        String problem,
        String decision,
        String rationale,
        String tradeOffs,
        String risks,
        String consequences,
        String status,
        UUID supersededBy,
        Integer adrNumber,
        OffsetDateTime submittedAt,
        OffsetDateTime updatedAt,
        OffsetDateTime resolvedAt,
        List<AlternativeDTO> alternatives,
        List<ReviewDTO> reviews
) {
    public record AlternativeDTO(UUID id, String name, String description, String pros, String cons, String reasonRejected, int sortOrder) {
        public static AlternativeDTO fromEntity(DecisionAlternative a) {
            return new AlternativeDTO(a.getId(), a.getName(), a.getDescription(), a.getPros(), a.getCons(), a.getReasonRejected(), a.getSortOrder());
        }
    }

    public record ReviewDTO(UUID id, UUID reviewerId, String outcome, String comment, OffsetDateTime createdAt) {
        public static ReviewDTO fromEntity(DecisionReview r) {
            return new ReviewDTO(r.getId(), r.getReviewerId(), r.getOutcome().name(), r.getComment(), r.getCreatedAt());
        }
    }

    public static ArchitectureDecisionResponse fromEntity(ArchitectureDecision d,
                                                           List<DecisionAlternative> alternatives,
                                                           List<DecisionReview> reviews) {
        return new ArchitectureDecisionResponse(
                d.getId(), d.getUserId(), d.getScenarioId(), d.getCompanyId(), d.getTeamId(),
                d.getTitle(), d.getContext(), d.getProblem(),
                d.getDecision(), d.getRationale(), d.getTradeOffs(), d.getRisks(), d.getConsequences(),
                d.getStatus().name(), d.getSupersedesBy(), d.getAdrNumber(),
                d.getSubmittedAt(), d.getUpdatedAt(), d.getResolvedAt(),
                alternatives.stream().map(AlternativeDTO::fromEntity).toList(),
                reviews.stream().map(ReviewDTO::fromEntity).toList()
        );
    }
}

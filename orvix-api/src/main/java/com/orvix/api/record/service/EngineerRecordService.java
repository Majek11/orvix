package com.orvix.api.record.service;

import com.orvix.api.competency.dto.*;
import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import com.orvix.api.competency.entity.CompetencyEvidence;
import com.orvix.api.competency.repository.CompetencyEvidenceRepository;
import com.orvix.api.competency.repository.CompetencyRepository;
import com.orvix.api.competency.service.CompetencyService;
import com.orvix.api.competency.service.ProgressionService;
import com.orvix.api.experience.entity.JourneyMilestone;
import com.orvix.api.experience.repository.JourneyMilestoneRepository;
import com.orvix.api.outcome.entity.EngineeringOutcome;
import com.orvix.api.outcome.repository.EngineeringOutcomeRepository;
import com.orvix.api.outcome.repository.OutcomeReflectionRepository;
import com.orvix.api.record.dto.EngineerRecordResponse;
import com.orvix.api.record.entity.FeaturedEvidence;
import com.orvix.api.record.repository.FeaturedEvidenceRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class EngineerRecordService {

    private final CompetencyService competencyService;
    private final ProgressionService progressionService;
    private final CompetencyEvidenceRepository evidenceRepository;
    private final CompetencyRepository competencyRepository;
    private final JourneyMilestoneRepository milestoneRepository;
    private final EngineeringOutcomeRepository outcomeRepository;
    private final OutcomeReflectionRepository reflectionRepository;
    private final FeaturedEvidenceRepository featuredEvidenceRepository;

    public EngineerRecordService(CompetencyService competencyService,
                                  ProgressionService progressionService,
                                  CompetencyEvidenceRepository evidenceRepository,
                                  CompetencyRepository competencyRepository,
                                  JourneyMilestoneRepository milestoneRepository,
                                  EngineeringOutcomeRepository outcomeRepository,
                                  OutcomeReflectionRepository reflectionRepository,
                                  FeaturedEvidenceRepository featuredEvidenceRepository) {
        this.competencyService = competencyService;
        this.progressionService = progressionService;
        this.evidenceRepository = evidenceRepository;
        this.competencyRepository = competencyRepository;
        this.milestoneRepository = milestoneRepository;
        this.outcomeRepository = outcomeRepository;
        this.reflectionRepository = reflectionRepository;
        this.featuredEvidenceRepository = featuredEvidenceRepository;
    }

    @Transactional
    public EngineerRecordResponse getRecord(UUID userId) {
        // 1. Competency profile + progression (getEngineerProfile calls getProgressionStatus internally)
        EngineerCompetencyProfileResponse profile = competencyService.getEngineerProfile(userId);
        ProgressionStatusResponse progression = progressionService.getProgressionStatus(userId);

        // 2. Journey narrative
        var journey = new EngineerRecordResponse.JourneySection(
                progression.currentTitle(), progression.currentLevelKey(),
                buildNarrative(profile, progression));

        // 3. Evidence — build competency lookup once
        var competencyMap = competencyRepository.findAll().stream()
                .collect(Collectors.toMap(c -> c.getId(), c -> c));

        // Fetch full evidence list; take first 20 for timeline, first 40 for evidence tab
        List<CompetencyEvidence> allEvidence = evidenceRepository
                .findByUserIdOrderByCreatedAtDesc(userId);
        List<CompetencyEvidence> timelineSlice  = allEvidence.stream().limit(20).toList();
        List<CompetencyEvidence> evidenceSlice   = allEvidence.stream().limit(40).toList();

        // Pre-fetch featured evidence and build a map<evidenceId, FeaturedEvidence> — no N+1
        List<FeaturedEvidence> featuredList = featuredEvidenceRepository
                .findByUserIdOrderByFeaturedAtDesc(userId);
        Map<UUID, FeaturedEvidence> featuredByEvidenceId = featuredList.stream()
                .collect(Collectors.toMap(FeaturedEvidence::getEvidenceId, f -> f, (a, b) -> a));

        // Evidence timeline (20 items)
        List<EngineerRecordResponse.EvidenceTimelineItem> timeline = timelineSlice.stream().map(e -> {
            var comp = competencyMap.get(e.getCompetencyId());
            UUID linked = e.getWorkAssignmentId() != null ? e.getWorkAssignmentId() : e.getReviewId();
            return new EngineerRecordResponse.EvidenceTimelineItem(
                    e.getId(), comp != null ? comp.getKey() : null, comp != null ? comp.getName() : null,
                    e.getAssessmentLevel(), e.getObservation(), e.getSource(), linked, e.getCreatedAt());
        }).toList();

        // 4. Milestones
        List<EngineerRecordResponse.MilestoneItem> milestones = milestoneRepository
                .findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(m -> new EngineerRecordResponse.MilestoneItem(
                        m.getId(), m.getMilestone(), humanizeKey(m.getMilestone()),
                        categorizeKey(m.getMilestone()), m.getResourceId(), m.getCreatedAt()))
                .toList();

        // 5. Featured evidence items (explicitly featured by engineer)
        List<EngineerRecordResponse.FeaturedEvidenceItem> featuredItems = featuredList.stream().map(f -> {
            CompetencyEvidence e = evidenceRepository.findById(f.getEvidenceId()).orElse(null);
            if (e == null) return null;
            var comp = competencyMap.get(e.getCompetencyId());
            return new EngineerRecordResponse.FeaturedEvidenceItem(
                    f.getId(), e.getId(),
                    comp != null ? comp.getKey() : null,
                    comp != null ? comp.getName() : null,
                    e.getAssessmentLevel(), e.getObservation(), e.getSource(),
                    f.getNote(), true, e.getCreatedAt());
        }).filter(Objects::nonNull).toList();

        // All evidence for Evidence tab (up to 40) — with featured flag from map
        List<EngineerRecordResponse.FeaturedEvidenceItem> allEvidenceItems = evidenceSlice.stream().map(e -> {
            var comp = competencyMap.get(e.getCompetencyId());
            FeaturedEvidence fe = featuredByEvidenceId.get(e.getId());
            return new EngineerRecordResponse.FeaturedEvidenceItem(
                    fe != null ? fe.getId() : null, e.getId(),
                    comp != null ? comp.getKey() : null,
                    comp != null ? comp.getName() : null,
                    e.getAssessmentLevel(), e.getObservation(), e.getSource(),
                    fe != null ? fe.getNote() : null,
                    fe != null, e.getCreatedAt());
        }).toList();

        // 6. Outcomes
        List<EngineeringOutcome> outcomes = outcomeRepository.findByUserIdOrderByCreatedAtDesc(userId);
        // Pre-fetch outcome IDs that have reflections — avoid N+1
        Set<UUID> outcomeIdsWithReflection = outcomes.stream()
                .filter(o -> reflectionRepository.findByOutcomeId(o.getId()).isPresent())
                .map(EngineeringOutcome::getId)
                .collect(Collectors.toSet());
        List<EngineerRecordResponse.OutcomeSummaryItem> outcomeSummaries = outcomes.stream().map(o ->
                new EngineerRecordResponse.OutcomeSummaryItem(
                        o.getId(), o.getDecisionId(), "Architecture Decision",
                        o.getOverallState(), o.getStatus(),
                        outcomeIdsWithReflection.contains(o.getId()), o.getRevealedAt()))
                .toList();

        // Decision: show explicitly featured items if any, else show most recent evidence as default
        List<EngineerRecordResponse.FeaturedEvidenceItem> displayFeatured =
                !featuredItems.isEmpty() ? featuredItems : allEvidenceItems.stream().limit(5).toList();

        return new EngineerRecordResponse(
                userId, journey,
                profile.demonstratedStrengths(),
                profile.developmentAreas(),
                profile.allCompetencies(),
                profile.totalEvidenceCount(),
                timeline, milestones,
                displayFeatured,
                outcomeSummaries
        );
    }

    @Transactional
    public void featureEvidence(UUID userId, UUID evidenceId, String note) {
        // Only your own evidence can be featured on your record (F13): another engineer's evidence id
        // would otherwise be shown, and presented, as yours.
        CompetencyEvidence evidence = evidenceRepository.findById(evidenceId)
                .orElseThrow(() -> new IllegalArgumentException("Evidence not found."));
        if (!evidence.getUserId().equals(userId)) {
            throw new IllegalArgumentException("Evidence not found.");
        }
        if (featuredEvidenceRepository.findByUserIdAndEvidenceId(userId, evidenceId).isEmpty()) {
            featuredEvidenceRepository.save(new FeaturedEvidence(userId, evidenceId, note));
        }
    }

    @Transactional
    public void unfeatureEvidence(UUID userId, UUID evidenceId) {
        featuredEvidenceRepository.deleteByUserIdAndEvidenceId(userId, evidenceId);
    }

    // ── Helpers ────────────────────────────────────────────────────────────

    private String buildNarrative(EngineerCompetencyProfileResponse profile, ProgressionStatusResponse progression) {
        List<CompetencyProfileItemDTO> strengths = profile.demonstratedStrengths();
        List<CompetencyProfileItemDTO> areas = profile.developmentAreas();
        int total = profile.totalEvidenceCount();

        if (total == 0) {
            return "Your engineering record is just beginning. Complete your first assignment to start building evidence.";
        }

        StringBuilder sb = new StringBuilder();
        sb.append("You have generated ").append(total).append(" evidence item").append(total != 1 ? "s" : "").append(" across your engineering work.");

        if (!strengths.isEmpty()) {
            sb.append(" Your strongest evidence is in ");
            sb.append(strengths.stream().limit(3).map(CompetencyProfileItemDTO::name).collect(Collectors.joining(", ")));
            sb.append(".");
        }

        if (!areas.isEmpty()) {
            sb.append(" Areas where additional evidence would strengthen your record: ");
            sb.append(areas.stream().limit(2).map(CompetencyProfileItemDTO::name).collect(Collectors.joining(", ")));
            sb.append(".");
        }

        return sb.toString();
    }

    private String humanizeKey(String key) {
        if (key == null) return "Milestone";
        if (key.startsWith("ADR_")) return "Architecture Decision Record";
        if (key.startsWith("INCIDENT_")) return "Production Incident";
        if (key.startsWith("PR_")) return "Pull Request";
        if (key.startsWith("COMPETENCY_DEMONSTRATED_")) return "Competency Demonstrated: " + key.replace("COMPETENCY_DEMONSTRATED_", "");
        if (key.startsWith("DEVELOPMENT_AREA_")) return "Development Area Identified";
        if (key.startsWith("POSTMORTEM_")) return "Postmortem Completed";
        return key.replace("_", " ").toLowerCase();
    }

    private String categorizeKey(String key) {
        if (key == null) return "OTHER";
        if (key.contains("ADR") || key.contains("DECISION")) return "DECISION";
        if (key.contains("INCIDENT")) return "INCIDENT";
        if (key.contains("PR") || key.contains("PULL_REQUEST")) return "PR";
        if (key.contains("POSTMORTEM")) return "EXPERIENCE";
        if (key.contains("COMPETENCY") || key.contains("DEVELOPMENT")) return "COMPETENCY";
        return "EXPERIENCE";
    }
}

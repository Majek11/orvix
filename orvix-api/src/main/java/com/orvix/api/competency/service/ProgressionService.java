package com.orvix.api.competency.service;

import com.orvix.api.competency.dto.ProgressionNextLevelRequirements;
import com.orvix.api.competency.dto.ProgressionStatusResponse;
import com.orvix.api.competency.entity.*;
import com.orvix.api.competency.repository.*;
import com.orvix.api.experience.service.JourneyProgressService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
public class ProgressionService {

    private final ProgressionLevelRepository levelRepository;
    private final EngineerProgressionRepository progressionRepository;
    private final EngineerCompetencyProfileRepository profileRepository;
    private final CompetencyEvidenceRepository evidenceRepository;
    private final JourneyProgressService journeyProgressService;

    public ProgressionService(ProgressionLevelRepository levelRepository,
                              EngineerProgressionRepository progressionRepository,
                              EngineerCompetencyProfileRepository profileRepository,
                              CompetencyEvidenceRepository evidenceRepository,
                              JourneyProgressService journeyProgressService) {
        this.levelRepository = levelRepository;
        this.progressionRepository = progressionRepository;
        this.profileRepository = profileRepository;
        this.evidenceRepository = evidenceRepository;
        this.journeyProgressService = journeyProgressService;
    }

    @Transactional
    public ProgressionStatusResponse getProgressionStatus(UUID userId) {
        EngineerProgression progression = progressionRepository.findByUserId(userId)
                .orElseGet(() -> {
                    EngineerProgression init = new EngineerProgression(UUID.randomUUID(), userId, "ENGINEERING_FOUNDATION");
                    return progressionRepository.save(init);
                });

        ProgressionLevel currentLevel = levelRepository.findByLevelKey(progression.getCurrentLevelKey())
                .orElseGet(() -> new ProgressionLevel(UUID.randomUUID(), progression.getCurrentLevelKey(), "Engineering Foundation", 1, "Starting engineering level focusing on core backend implementation basics.", 0, 0));

        List<ProgressionLevel> allLevels = levelRepository.findAllByOrderByRankOrderAsc();
        ProgressionLevel nextLevel = allLevels.stream()
                .filter(l -> l.getRankOrder() > currentLevel.getRankOrder())
                .findFirst()
                .orElse(null);

        List<EngineerCompetencyProfile> profiles = profileRepository.findByUserId(userId);
        long capableCount = profiles.stream()
                .filter(p -> p.getCurrentLevel().isAtLeast(CompetencyAssessmentLevel.CAPABLE))
                .count();

        int totalEvidence = evidenceRepository.findByUserIdOrderByCreatedAtDesc(userId).size();

        ProgressionNextLevelRequirements nextReqs = null;
        if (nextLevel != null) {
            nextReqs = new ProgressionNextLevelRequirements(
                    nextLevel.getLevelKey(),
                    nextLevel.getTitle(),
                    nextLevel.getMinCapableCompetencies(),
                    (int) capableCount,
                    nextLevel.getMinTotalEvidence(),
                    totalEvidence,
                    List.of("Demonstrate capability in remaining target competencies", "Accumulate required evidence across work assignments")
            );
        }

        return new ProgressionStatusResponse(
                currentLevel.getLevelKey(),
                currentLevel.getTitle(),
                currentLevel.getDescription(),
                currentLevel.getRankOrder(),
                progression.getAchievedAt(),
                nextReqs
        );
    }

    @Transactional
    public boolean evaluateAndUpgradeProgression(UUID userId) {
        EngineerProgression progression = progressionRepository.findByUserId(userId)
                .orElseGet(() -> progressionRepository.save(new EngineerProgression(UUID.randomUUID(), userId, "ENGINEERING_FOUNDATION")));

        ProgressionLevel currentLevel = levelRepository.findByLevelKey(progression.getCurrentLevelKey())
                .orElseGet(() -> new ProgressionLevel(UUID.randomUUID(), progression.getCurrentLevelKey(), "Engineering Foundation", 1, "Starting engineering level focusing on core backend implementation basics.", 0, 0));

        List<ProgressionLevel> allLevels = levelRepository.findAllByOrderByRankOrderAsc();
        List<EngineerCompetencyProfile> profiles = profileRepository.findByUserId(userId);

        long capableCount = profiles.stream()
                .filter(p -> p.getCurrentLevel().isAtLeast(CompetencyAssessmentLevel.CAPABLE))
                .count();

        int totalEvidence = evidenceRepository.findByUserIdOrderByCreatedAtDesc(userId).size();

        ProgressionLevel highestEligible = currentLevel;
        for (ProgressionLevel l : allLevels) {
            if (l.getRankOrder() > currentLevel.getRankOrder()) {
                if (capableCount >= l.getMinCapableCompetencies() && totalEvidence >= l.getMinTotalEvidence()) {
                    highestEligible = l;
                }
            }
        }

        if (highestEligible.getRankOrder() > currentLevel.getRankOrder()) {
            progression.setCurrentLevelKey(highestEligible.getLevelKey());
            progression.setAchievedAt(java.time.OffsetDateTime.now());
            progressionRepository.save(progression);

            journeyProgressService.recordMilestone(userId, "PROGRESSION_ACHIEVED_" + highestEligible.getLevelKey(), highestEligible.getId());
            return true;
        }

        return false;
    }
}

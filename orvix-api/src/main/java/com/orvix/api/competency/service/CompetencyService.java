package com.orvix.api.competency.service;

import com.orvix.api.competency.dto.*;
import com.orvix.api.competency.entity.*;
import com.orvix.api.competency.repository.*;
import com.orvix.api.experience.service.JourneyProgressService;
import com.orvix.api.simulation.catalog.entity.CompanyEnrollment;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class CompetencyService {

    private final CompetencyRepository competencyRepository;
    private final CompetencyEvidenceRepository evidenceRepository;
    private final EngineerCompetencyProfileRepository profileRepository;
    private final ProgressionService progressionService;
    private final JourneyProgressService journeyProgressService;
    private final CompanyEnrollmentRepository enrollmentRepository;
    private final CompanyRepository companyRepository;

    public CompetencyService(CompetencyRepository competencyRepository,
                             CompetencyEvidenceRepository evidenceRepository,
                             EngineerCompetencyProfileRepository profileRepository,
                             ProgressionService progressionService,
                             JourneyProgressService journeyProgressService,
                             CompanyEnrollmentRepository enrollmentRepository,
                             CompanyRepository companyRepository) {
        this.competencyRepository = competencyRepository;
        this.evidenceRepository = evidenceRepository;
        this.profileRepository = profileRepository;
        this.progressionService = progressionService;
        this.journeyProgressService = journeyProgressService;
        this.enrollmentRepository = enrollmentRepository;
        this.companyRepository = companyRepository;
    }

    @Transactional
    public EngineerCompetencyProfileResponse getEngineerProfile(UUID userId) {
        List<Competency> allCompetencies = competencyRepository.findAll();
        List<EngineerCompetencyProfile> profiles = profileRepository.findByUserId(userId);
        Map<UUID, EngineerCompetencyProfile> profileMap = profiles.stream()
                .collect(Collectors.toMap(EngineerCompetencyProfile::getCompetencyId, p -> p, (p1, p2) -> p1));

        List<CompetencyProfileItemDTO> items = new ArrayList<>();
        int totalEvidence = 0;

        for (Competency c : allCompetencies) {
            EngineerCompetencyProfile p = profileMap.get(c.getId());
            CompetencyAssessmentLevel level = p != null ? p.getCurrentLevel() : CompetencyAssessmentLevel.NOT_OBSERVED;
            int count = p != null ? p.getEvidenceCount() : 0;
            totalEvidence += count;

            List<CompetencyEvidence> evidences = evidenceRepository
                    .findByUserIdAndCompetencyIdOrderByCreatedAtDesc(userId, c.getId());

            List<CompetencyEvidenceDTO> evidenceDTOs = evidences.stream()
                    .map(e -> new CompetencyEvidenceDTO(
                            e.getId(),
                            c.getId(),
                            c.getKey(),
                            c.getName(),
                            e.getAssessmentLevel(),
                            e.getObservation(),
                            e.getSource(),
                            e.getReviewId(),
                            e.getWorkAssignmentId(),
                            e.getCreatedAt()
                    ))
                    .collect(Collectors.toList());

            items.add(new CompetencyProfileItemDTO(
                    c.getKey(),
                    c.getName(),
                    c.getCategory(),
                    c.getDescription(),
                    level,
                    count,
                    p != null ? p.getLastEvaluatedAt() : null,
                    evidenceDTOs
            ));
        }

        List<CompetencyProfileItemDTO> strengths = items.stream()
                .filter(i -> i.currentLevel().isAtLeast(CompetencyAssessmentLevel.CAPABLE))
                .sorted(Comparator.comparingInt((CompetencyProfileItemDTO i) -> i.currentLevel().getRank()).reversed())
                .collect(Collectors.toList());

        List<CompetencyProfileItemDTO> developmentAreas = items.stream()
                .filter(i -> i.currentLevel() == CompetencyAssessmentLevel.DEVELOPING || i.currentLevel() == CompetencyAssessmentLevel.INTRODUCED)
                .collect(Collectors.toList());

        ProgressionStatusResponse progression = progressionService.getProgressionStatus(userId);
        Optional<CompanyEnrollment> enrollment = enrollmentRepository.findFirstByUserIdOrderByEnrolledAtDesc(userId);
        String companyName = enrollment.flatMap(e -> companyRepository.findById(e.getCompanyId())).map(Company::getName).orElse(null);

        return new EngineerCompetencyProfileResponse(
                userId,
                progression.currentTitle(),
                progression.currentLevelKey(),
                strengths,
                developmentAreas,
                items,
                totalEvidence,
                companyName,
                enrollment.map(CompanyEnrollment::getRole).orElse(null)
        );
    }

    @Transactional
    public DevelopmentAreaResponse getDevelopmentAreas(UUID userId) {
        List<CompetencyProfileItemDTO> allItems = getEngineerProfile(userId).allCompetencies();
        List<DevelopmentAreaItem> devItems = new ArrayList<>();

        for (CompetencyProfileItemDTO item : allItems) {
            if (item.currentLevel() == CompetencyAssessmentLevel.DEVELOPING ||
                item.currentLevel() == CompetencyAssessmentLevel.INTRODUCED) {
                
                String reason = item.currentLevel() == CompetencyAssessmentLevel.DEVELOPING
                        ? "Recent review evaluations indicated areas needing improvement in " + item.name() + "."
                        : "Initial evidence introduced for " + item.name() + ". Further evidence needed to demonstrate capability.";

                List<String> obs = item.recentEvidence().stream()
                        .map(CompetencyEvidenceDTO::observation)
                        .limit(3)
                        .collect(Collectors.toList());

                devItems.add(new DevelopmentAreaItem(
                        item.key(),
                        item.name(),
                        item.currentLevel(),
                        reason,
                        obs
                ));
            }
        }

        String recommendedCategory = devItems.isEmpty() ? "Architecture" :
                allItems.stream()
                        .filter(i -> i.currentLevel() == CompetencyAssessmentLevel.NOT_OBSERVED || i.currentLevel() == CompetencyAssessmentLevel.INTRODUCED)
                        .map(CompetencyProfileItemDTO::category)
                        .findFirst()
                        .orElse("Quality Assurance");

        return new DevelopmentAreaResponse(devItems, recommendedCategory);
    }

    @Transactional
    public CompetencyEvidence recordEvidence(UUID userId,
                                             String competencyKey,
                                             UUID reviewId,
                                             UUID workAssignmentId,
                                             CompetencyAssessmentLevel level,
                                             String observation,
                                             String source) {
        Competency competency = competencyRepository.findByKey(competencyKey).orElse(null);
        if (competency == null) {
            return null;
        }

        CompetencyEvidence evidence = new CompetencyEvidence(
                UUID.randomUUID(),
                userId,
                competency.getId(),
                reviewId,
                workAssignmentId,
                level,
                observation,
                source != null ? source : "REVIEW"
        );

        evidenceRepository.save(evidence);

        // Update profile
        EngineerCompetencyProfile profile = profileRepository
                .findByUserIdAndCompetencyId(userId, competency.getId())
        .orElseGet(() -> new EngineerCompetencyProfile(UUID.randomUUID(), userId, competency.getId(), CompetencyAssessmentLevel.NOT_OBSERVED, 0));

        // Aggregate level based on highest evidence level
        if (level.getRank() > profile.getCurrentLevel().getRank()) {
            profile.setCurrentLevel(level);
        }
        profile.setEvidenceCount(profile.getEvidenceCount() + 1);
        profile.setLastEvaluatedAt(java.time.OffsetDateTime.now());
        profileRepository.save(profile);

        // Record timeline milestone
        if (level.isAtLeast(CompetencyAssessmentLevel.CAPABLE)) {
            journeyProgressService.recordMilestone(userId, "COMPETENCY_DEMONSTRATED_" + competency.getKey(), competency.getId());
        } else if (level == CompetencyAssessmentLevel.DEVELOPING || level == CompetencyAssessmentLevel.INTRODUCED) {
            journeyProgressService.recordMilestone(userId, "DEVELOPMENT_AREA_IDENTIFIED_" + competency.getKey(), competency.getId());
        }

        // Trigger progression check
        progressionService.evaluateAndUpgradeProgression(userId);

        return evidence;
    }
}

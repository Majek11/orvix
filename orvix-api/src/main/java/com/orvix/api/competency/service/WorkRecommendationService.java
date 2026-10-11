package com.orvix.api.competency.service;

import com.orvix.api.competency.dto.DevelopmentAreaResponse;
import com.orvix.api.competency.dto.RecommendedWorkItemDTO;
import com.orvix.api.competency.dto.WorkRecommendationResponse;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;
import java.util.stream.Collectors;

@Service
public class WorkRecommendationService {

    private final CompetencyService competencyService;
    private final WorkAssignmentRepository workAssignmentRepository;

    public WorkRecommendationService(CompetencyService competencyService,
                                     WorkAssignmentRepository workAssignmentRepository) {
        this.competencyService = competencyService;
        this.workAssignmentRepository = workAssignmentRepository;
    }

    @Transactional
    public WorkRecommendationResponse getRecommendedWork(UUID userId) {
        DevelopmentAreaResponse devAreas = competencyService.getDevelopmentAreas(userId);
        
        String targetCompetencyKey = "TESTING";
        String targetCompetencyName = "Testing";
        String rationaleSummary = "Recommended based on your current engineering development focus.";

        if (!devAreas.developmentAreas().isEmpty()) {
            var firstDev = devAreas.developmentAreas().get(0);
            targetCompetencyKey = firstDev.competencyKey();
            targetCompetencyName = firstDev.competencyName();
            rationaleSummary = "Recommended work assignment to strengthen your demonstrated capability in " + targetCompetencyName + ".";
        }

        List<WorkAssignment> allAssignments = workAssignmentRepository.findAll();
        List<RecommendedWorkItemDTO> recommendations = new ArrayList<>();

        final String targetKey = targetCompetencyKey;
        final String targetName = targetCompetencyName;

        for (WorkAssignment wa : allAssignments) {
            String titleLower = wa.getTitle() != null ? wa.getTitle().toLowerCase() : "";
            String descLower = wa.getDescription() != null ? wa.getDescription().toLowerCase() : "";

            boolean matchesKey = titleLower.contains(targetKey.toLowerCase().replace("_", " ")) ||
                                descLower.contains(targetKey.toLowerCase().replace("_", " "));

            String rationale = matchesKey
                    ? "Directly challenges your " + targetName + " engineering capabilities."
                    : "Provides opportunity to build evidence for " + targetName + " and API Architecture.";

            recommendations.add(new RecommendedWorkItemDTO(
                    wa.getId(),
                    wa.getTitle(),
                    wa.getDescription(),
                    wa.getDifficulty() != null ? wa.getDifficulty() : "INTERMEDIATE",
                    wa.getDifficulty() != null ? wa.getDifficulty() : "INTERMEDIATE",
                    wa.getEstimatedMinutes() != null ? wa.getEstimatedMinutes() : 45,
                    targetKey,
                    targetName,
                    rationale
            ));
        }

        // Sort so matches appear first
        recommendations.sort((a, b) -> {
            boolean aMatch = a.rationale().startsWith("Directly");
            boolean bMatch = b.rationale().startsWith("Directly");
            if (aMatch && !bMatch) return -1;
            if (!aMatch && bMatch) return 1;
            return 0;
        });

        return new WorkRecommendationResponse(
                recommendations.stream().limit(5).collect(Collectors.toList()),
                targetCompetencyKey,
                rationaleSummary
        );
    }
}

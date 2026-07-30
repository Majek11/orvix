package com.orvix.api.simulation.work.service;

import com.orvix.api.simulation.work.entity.CompletionRequirement;
import com.orvix.api.simulation.work.repository.CompletionRequirementRepository;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.UUID;

@Service
public class CompletionService {
    private final CompletionRequirementRepository completionRequirementRepository;

    public CompletionService(CompletionRequirementRepository completionRequirementRepository) {
        this.completionRequirementRepository = completionRequirementRepository;
    }

    public List<CompletionRequirement> getRequirements(UUID assignmentId) {
        return completionRequirementRepository.findByWorkAssignmentId(assignmentId);
    }
}

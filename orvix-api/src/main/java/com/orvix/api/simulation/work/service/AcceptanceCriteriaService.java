package com.orvix.api.simulation.work.service;

import com.orvix.api.simulation.work.entity.AcceptanceCriteria;
import com.orvix.api.simulation.work.repository.AcceptanceCriteriaRepository;
import org.springframework.stereotype.Service;
import java.util.List;
import java.util.UUID;

@Service
public class AcceptanceCriteriaService {
    private final AcceptanceCriteriaRepository acceptanceCriteriaRepository;

    public AcceptanceCriteriaService(AcceptanceCriteriaRepository acceptanceCriteriaRepository) {
        this.acceptanceCriteriaRepository = acceptanceCriteriaRepository;
    }

    public List<AcceptanceCriteria> getCriteriaForAssignment(UUID assignmentId) {
        return acceptanceCriteriaRepository.findByWorkAssignmentIdOrderBySortOrderAsc(assignmentId);
    }
}

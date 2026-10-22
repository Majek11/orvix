package com.orvix.api.simulation.work.service;

import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import org.springframework.stereotype.Service;
import java.util.UUID;

@Service
public class WorkAssignmentService {
    private final WorkAssignmentRepository workAssignmentRepository;

    public WorkAssignmentService(WorkAssignmentRepository workAssignmentRepository) {
        this.workAssignmentRepository = workAssignmentRepository;
    }

    public WorkAssignment getWorkAssignment(UUID assignmentId) {
        return workAssignmentRepository.findById(assignmentId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Work assignment not found"));
    }
}

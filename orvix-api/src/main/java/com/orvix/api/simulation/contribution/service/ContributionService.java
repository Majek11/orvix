package com.orvix.api.simulation.contribution.service;

import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.contribution.dto.PullRequestResponse;
import com.orvix.api.simulation.contribution.dto.SubmitContributionRequest;
import com.orvix.api.simulation.contribution.entity.Contribution;
import com.orvix.api.simulation.contribution.entity.PullRequest;
import com.orvix.api.simulation.contribution.repository.ContributionRepository;
import com.orvix.api.simulation.contribution.repository.PullRequestRepository;
import com.orvix.api.simulation.task.entity.Task;
import com.orvix.api.simulation.task.repository.TaskRepository;
import com.orvix.api.timeline.service.TimelineService;
import com.orvix.api.audit.service.AuditService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

@Service
public class ContributionService {

    private final ContributionRepository contributionRepository;
    private final PullRequestRepository pullRequestRepository;
    private final EngineerAssignmentRepository assignmentRepository;
    private final TaskRepository taskRepository;
    private final TimelineService timelineService;
    private final com.orvix.api.simulation.work.repository.WorkAssignmentRepository workAssignmentRepository;
    private final AuditService auditService;

    public ContributionService(ContributionRepository contributionRepository,
                               PullRequestRepository pullRequestRepository,
                               EngineerAssignmentRepository assignmentRepository,
                               TaskRepository taskRepository,
                               TimelineService timelineService,
                               com.orvix.api.simulation.work.repository.WorkAssignmentRepository workAssignmentRepository,
                               AuditService auditService) {
        this.contributionRepository = contributionRepository;
        this.pullRequestRepository = pullRequestRepository;
        this.assignmentRepository = assignmentRepository;
        this.taskRepository = taskRepository;
        this.timelineService = timelineService;
        this.workAssignmentRepository = workAssignmentRepository;
        this.auditService = auditService;
    }

    @Transactional
    public PullRequestResponse submitContribution(UUID userId, SubmitContributionRequest request) {
        EngineerAssignment assignment = assignmentRepository.findActiveByUserId(userId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "No active assignment found"));
                
        UUID repositoryId = null;
        if (assignment.getWorkAssignmentId() != null) {
            com.orvix.api.simulation.work.entity.WorkAssignment wa = workAssignmentRepository.findById(assignment.getWorkAssignmentId())
                    .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Work assignment not found"));
            repositoryId = wa.getRepositoryId();
            // The work assignment is shared catalogue content; the contribution/PR carries this
            // engineer's review state.
        } else {
            Task task = taskRepository.findById(assignment.getTaskId())
                    .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Assigned task not found"));
            repositoryId = task.getRepositoryId();
            task.setStatus("IN_REVIEW");
            taskRepository.save(task);
        }
                
        if (repositoryId == null) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "Task has no associated repository to contribute to");
        }

        Contribution contribution = new Contribution(
                UUID.randomUUID(),
                assignment.getId(),
                userId,
                repositoryId,
                request.branch(),
                request.commitReference(),
                "Code contribution",
                LocalDateTime.now()
        );
        contributionRepository.save(contribution);

        PullRequest pr = new PullRequest(
                UUID.randomUUID(),
                contribution.getId(),
                request.pullRequestTitle(),
                request.pullRequestDescription(),
                "OPEN",
                LocalDateTime.now()
        );
        pullRequestRepository.save(pr);
        
        auditService.logEvent(userId, "Submission Created", null, null);
        // Log to timeline
        timelineService.recordEvent(userId, "SUBMITTED_PULL_REQUEST", pr.getId());

        return new PullRequestResponse(
                pr.getId().toString(),
                pr.getTitle(),
                pr.getDescription(),
                contribution.getBranch(),
                contribution.getCommitReference(),
                pr.getStatus()
        );
    }

    @Transactional(readOnly = true)
    public Optional<PullRequestResponse> getPullRequestForUser(UUID userId) {
        return contributionRepository.findByUserId(userId)
                .flatMap(contrib -> pullRequestRepository.findByContributionId(contrib.getId())
                        .map(pr -> new PullRequestResponse(
                                pr.getId().toString(),
                                pr.getTitle(),
                                pr.getDescription(),
                                contrib.getBranch(),
                                contrib.getCommitReference(),
                                pr.getStatus()
                        ))
                );
    }
}

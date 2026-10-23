package com.orvix.api.simulation.assignment.service;

import com.orvix.api.audit.service.AuditService;
import com.orvix.api.github.entity.WorkRepositoryLink;
import com.orvix.api.github.entity.WorkState;
import com.orvix.api.github.repository.WorkRepositoryLinkRepository;
import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.catalog.entity.CompanyEnrollment;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.EnumSet;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;

/**
 * Moves an engineer from a finished ticket to the next one at their company.
 *
 * <p>A ticket is finished once a reviewer approved it or its pull request was merged. The next
 * ticket is the company's lowest-sequence PUBLISHED ticket the engineer has not had yet. The old
 * assignment is kept as COMPLETED (its pull request and reviews stay in the engineer's history).
 */
@Service
public class NextTicketService {

    static final Set<WorkState> FINISHED = EnumSet.of(WorkState.APPROVED, WorkState.COMPLETED);

    private final EngineerAssignmentRepository assignmentRepository;
    private final WorkRepositoryLinkRepository linkRepository;
    private final WorkAssignmentRepository workAssignmentRepository;
    private final CompanyEnrollmentRepository enrollmentRepository;
    private final CompanyRepository companyRepository;
    private final TimelineService timelineService;
    private final AuditService auditService;

    public NextTicketService(EngineerAssignmentRepository assignmentRepository,
                             WorkRepositoryLinkRepository linkRepository,
                             WorkAssignmentRepository workAssignmentRepository,
                             CompanyEnrollmentRepository enrollmentRepository,
                             CompanyRepository companyRepository,
                             TimelineService timelineService,
                             AuditService auditService) {
        this.assignmentRepository = assignmentRepository;
        this.linkRepository = linkRepository;
        this.workAssignmentRepository = workAssignmentRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.companyRepository = companyRepository;
        this.timelineService = timelineService;
        this.auditService = auditService;
    }

    /** Whether the engineer's current ticket is done (approved or merged). */
    @Transactional(readOnly = true)
    public boolean isCurrentFinished(UUID userId) {
        return assignmentRepository.findActiveByUserId(userId).map(this::isFinished).orElse(false);
    }

    /** The ticket "Start next ticket" would give, if the current one is finished and one is left. */
    @Transactional(readOnly = true)
    public Optional<WorkAssignment> preview(UUID userId) {
        Optional<EngineerAssignment> current = assignmentRepository.findActiveByUserId(userId);
        if (current.isPresent() && !isFinished(current.get())) {
            return Optional.empty();
        }
        return enrollmentRepository.findFirstByUserIdOrderByEnrolledAtDesc(userId)
                .flatMap(e -> workAssignmentRepository.findFirstUnassignedWorkAssignmentForUser(e.getCompanyId(), userId));
    }

    @Transactional
    public WorkAssignment startNext(UUID userId) {
        Optional<EngineerAssignment> current = assignmentRepository.findActiveByUserId(userId);
        if (current.isPresent() && !isFinished(current.get())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Finish your current ticket first: it needs an approved review or a merged pull request.");
        }
        CompanyEnrollment enrollment = enrollmentRepository.findFirstByUserIdOrderByEnrolledAtDesc(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT, "Complete onboarding first."));
        WorkAssignment next = workAssignmentRepository.findFirstUnassignedWorkAssignmentForUser(enrollment.getCompanyId(), userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.CONFLICT,
                        "You've finished every ticket at " + companyName(enrollment) + ". New tickets are on the way."));

        current.ifPresent(a -> {
            a.complete();
            // Flush first: at most one ACTIVE assignment per engineer is enforced by a unique index.
            assignmentRepository.saveAndFlush(a);
        });
        assignmentRepository.save(new EngineerAssignment(UUID.randomUUID(), userId, null, next.getId(), "ACTIVE", LocalDateTime.now()));
        timelineService.recordEvent(userId, "STARTED_NEXT_TICKET", next.getId());
        auditService.logEvent(userId, "Work Started", null, null);
        return next;
    }

    private boolean isFinished(EngineerAssignment assignment) {
        return linkRepository.findByAssignmentId(assignment.getId())
                .map(WorkRepositoryLink::getWorkState)
                .map(FINISHED::contains)
                .orElse(false);
    }

    private String companyName(CompanyEnrollment enrollment) {
        return companyRepository.findById(enrollment.getCompanyId()).map(c -> c.getName()).orElse("your company");
    }
}

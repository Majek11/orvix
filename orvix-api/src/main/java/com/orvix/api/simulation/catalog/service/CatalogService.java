package com.orvix.api.simulation.catalog.service;

import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.catalog.dto.CatalogResponse;
import com.orvix.api.simulation.catalog.entity.CompanyEnrollment;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.task.entity.Task;
import com.orvix.api.simulation.task.repository.TaskRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class CatalogService {

    private final CompanyRepository companyRepository;
    private final CompanyEnrollmentRepository enrollmentRepository;
    private final EngineerAssignmentRepository assignmentRepository;
    private final TaskRepository taskRepository;
    private final WorkAssignmentRepository workAssignmentRepository;
    private final TimelineService timelineService;
    private final com.orvix.api.billing.service.EntitlementService entitlementService;

    public CatalogService(CompanyRepository companyRepository,
                          CompanyEnrollmentRepository enrollmentRepository,
                          EngineerAssignmentRepository assignmentRepository,
                          TaskRepository taskRepository,
                          WorkAssignmentRepository workAssignmentRepository,
                          TimelineService timelineService,
                          com.orvix.api.billing.service.EntitlementService entitlementService) {
        this.companyRepository = companyRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.assignmentRepository = assignmentRepository;
        this.taskRepository = taskRepository;
        this.workAssignmentRepository = workAssignmentRepository;
        this.entitlementService = entitlementService;
        this.timelineService = timelineService;
    }

    @Transactional(readOnly = true)
    public List<CatalogResponse> getCatalog() {
        // Only companies an engineer can actually work at: published, with at least one published ticket.
        return companyRepository.findAll().stream()
                .filter(c -> "PUBLISHED".equals(c.getPublication()))
                .filter(c -> workAssignmentRepository.existsPublishedTicketForCompany(c.getId()))
                .sorted(java.util.Comparator.comparing(com.orvix.api.simulation.company.entity.Company::getName))
                .map(CatalogService::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public Optional<CatalogResponse> getEnrolledCompany(UUID userId) {
        return enrollmentRepository.findByUserId(userId)
                .flatMap(e -> companyRepository.findById(e.getCompanyId()))
                .map(CatalogService::toResponse);
    }

    private static CatalogResponse toResponse(com.orvix.api.simulation.company.entity.Company c) {
        return new CatalogResponse(c.getId(), c.getName(), c.getIndustry(), c.getDescription(),
                com.orvix.api.company.dto.CompanyBrandDTO.of(c));
    }

    @Transactional
    public void enroll(UUID userId, UUID companyId) {
        if (enrollmentRepository.findByUserId(userId).isPresent()) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "User is already enrolled in a company.");
        }
        companyRepository.findById(companyId)
                .filter(c -> "PUBLISHED".equals(c.getPublication()))
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Company not found."));
        entitlementService.requireCompanyAccess(userId, companyId);

        CompanyEnrollment enrollment = new CompanyEnrollment(
                UUID.randomUUID(),
                userId,
                companyId,
                "Backend Engineer",
                LocalDateTime.now()
        );
        enrollmentRepository.save(enrollment);

        // Assign task
        WorkAssignment availableTask = workAssignmentRepository.findFirstUnassignedWorkAssignmentForUser(companyId, userId)
                .orElseGet(() -> workAssignmentRepository.findFirstAvailableWorkAssignmentByCompanyId(companyId, "AVAILABLE")
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "No available tasks for this company")));

        // Work assignments are a shared catalogue: one engineer taking a task must not change it for
        // everyone else. Per-user progress lives on EngineerAssignment.

        EngineerAssignment assignment = new EngineerAssignment(
                UUID.randomUUID(),
                userId,
                null,
                availableTask.getId(),
                "ACTIVE",
                LocalDateTime.now()
        );
        assignmentRepository.save(assignment);

        timelineService.recordEvent(userId, "JOINED_COMPANY", companyId);
    }
}

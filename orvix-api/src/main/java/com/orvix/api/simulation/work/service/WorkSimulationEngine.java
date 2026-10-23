package com.orvix.api.simulation.work.service;

import com.orvix.api.simulation.work.entity.*;
import com.orvix.api.simulation.work.repository.EngineeringNoteRepository;
import com.orvix.api.simulation.work.repository.WorkCategoryRepository;
import com.orvix.api.simulation.assignment.dto.WorkspaceResponse;
import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.product.entity.Product;
import com.orvix.api.simulation.product.repository.ProductRepository;
import com.orvix.api.simulation.repository.entity.Repository;
import com.orvix.api.simulation.sprint.entity.Sprint;
import com.orvix.api.simulation.sprint.repository.SprintRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.UUID;
import java.util.List;

@Service
public class WorkSimulationEngine {
    private final WorkAssignmentService workAssignmentService;
    private final AcceptanceCriteriaService acceptanceCriteriaService;
    private final CompletionService completionService;
    private final RepositoryContextService repositoryContextService;
    private final EngineeringNoteRepository engineeringNoteRepository;
    private final WorkCategoryRepository workCategoryRepository;
    
    private final EngineerAssignmentRepository engineerAssignmentRepository;
    private final SprintRepository sprintRepository;
    private final TeamRepository teamRepository;
    private final CompanyRepository companyRepository;
    private final ProductRepository productRepository;
    private final com.orvix.api.simulation.assignment.service.NextTicketService nextTicketService;

    public WorkSimulationEngine(WorkAssignmentService workAssignmentService,
                                AcceptanceCriteriaService acceptanceCriteriaService,
                                CompletionService completionService,
                                RepositoryContextService repositoryContextService,
                                EngineeringNoteRepository engineeringNoteRepository,
                                WorkCategoryRepository workCategoryRepository,
                                EngineerAssignmentRepository engineerAssignmentRepository,
                                SprintRepository sprintRepository,
                                TeamRepository teamRepository,
                                CompanyRepository companyRepository,
                                ProductRepository productRepository,
                                com.orvix.api.simulation.assignment.service.NextTicketService nextTicketService) {
        this.workAssignmentService = workAssignmentService;
        this.acceptanceCriteriaService = acceptanceCriteriaService;
        this.completionService = completionService;
        this.repositoryContextService = repositoryContextService;
        this.engineeringNoteRepository = engineeringNoteRepository;
        this.workCategoryRepository = workCategoryRepository;
        this.engineerAssignmentRepository = engineerAssignmentRepository;
        this.sprintRepository = sprintRepository;
        this.teamRepository = teamRepository;
        this.companyRepository = companyRepository;
        this.productRepository = productRepository;
        this.nextTicketService = nextTicketService;
    }

    @Transactional(readOnly = true)
    public WorkspaceResponse loadWorkSimulation(UUID userId) {
        EngineerAssignment assignment = engineerAssignmentRepository.findActiveByUserId(userId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "No active simulation assignment found."));

        if (assignment.getWorkAssignmentId() == null) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "This assignment uses legacy Tasks. Please reset your environment to use the Work Simulation Engine.");
        }

        WorkAssignment work = workAssignmentService.getWorkAssignment(assignment.getWorkAssignmentId());
        WorkCategory category = workCategoryRepository.findById(work.getCategoryId()).orElse(null);
        Sprint sprint = sprintRepository.findById(work.getSprintId()).orElseThrow();
        Team team = teamRepository.findById(sprint.getTeamId()).orElseThrow();
        Company company = companyRepository.findById(team.getCompanyId()).orElseThrow();
        
        Repository repo = repositoryContextService.getRepositoryContext(work.getRepositoryId());
        Product product = productRepository.findById(repo.getProductId()).orElseThrow();

        List<AcceptanceCriteria> criteria = acceptanceCriteriaService.getCriteriaForAssignment(work.getId());
        List<CompletionRequirement> completionReqs = completionService.getRequirements(work.getId());
        List<EngineeringNote> notes = engineeringNoteRepository.findByWorkAssignmentIdOrderBySortOrderAsc(work.getId());

        return new WorkspaceResponse(
                assignment.getId(),
                new WorkspaceResponse.CompanyWorkspaceDTO(company.getName(), team.getName()),
                new WorkspaceResponse.ProductWorkspaceDTO(product.getName(), product.getDescription()),
                new WorkspaceResponse.RepositoryWorkspaceDTO(repo.getName(), repo.getLanguage(), repo.getFramework()),
                new WorkspaceResponse.WorkAssignmentDTO(
                        category != null ? category.getDisplayName() : "Engineering Work",
                        work.getTitle(),
                        work.getDescription(),
                        work.getBusinessContext(),
                        work.getEngineeringContext(),
                        work.getRequirements(),
                        work.getEstimatedMinutes(),
                        work.getDifficulty(),
                        criteria.stream().map(c -> c.getDescription()).toList(),
                        notes.stream().map(n -> n.getAuthorRole() + ": " + n.getContent()).toList(),
                        completionReqs.stream().map(cr -> cr.getDescription()).toList()
                ),
                new WorkspaceResponse.NextTicketDTO(
                        nextTicketService.isCurrentFinished(userId),
                        nextTicketService.preview(userId).map(WorkAssignment::getTitle).orElse(null)
                )
        );
    }
}

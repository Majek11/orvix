package com.orvix.api.simulation.assignment.service;

import com.orvix.api.simulation.assignment.dto.WorkspaceResponse;
import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.product.entity.Product;
import com.orvix.api.simulation.product.repository.ProductRepository;
import com.orvix.api.simulation.repository.entity.Repository;
import com.orvix.api.simulation.repository.repository.RepositoryRepository;
import com.orvix.api.simulation.sprint.entity.Sprint;
import com.orvix.api.simulation.sprint.repository.SprintRepository;
import com.orvix.api.simulation.task.entity.Task;
import com.orvix.api.simulation.task.repository.TaskRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
public class WorkspaceService {

    private final EngineerAssignmentRepository assignmentRepository;
    private final TaskRepository taskRepository;
    private final SprintRepository sprintRepository;
    private final TeamRepository teamRepository;
    private final CompanyRepository companyRepository;
    private final RepositoryRepository repositoryRepository;
    private final ProductRepository productRepository;

    public WorkspaceService(EngineerAssignmentRepository assignmentRepository,
                            TaskRepository taskRepository,
                            SprintRepository sprintRepository,
                            TeamRepository teamRepository,
                            CompanyRepository companyRepository,
                            RepositoryRepository repositoryRepository,
                            ProductRepository productRepository) {
        this.assignmentRepository = assignmentRepository;
        this.taskRepository = taskRepository;
        this.sprintRepository = sprintRepository;
        this.teamRepository = teamRepository;
        this.companyRepository = companyRepository;
        this.repositoryRepository = repositoryRepository;
        this.productRepository = productRepository;
    }

    @Transactional(readOnly = true)
    public WorkspaceResponse getWorkspace(UUID userId) {
        EngineerAssignment assignment = assignmentRepository.findByUserId(userId)
                .orElseThrow(() -> new RuntimeException("No active simulation assignment found. Please enter simulation first."));

        Task task = taskRepository.findById(assignment.getTaskId())
                .orElseThrow(() -> new RuntimeException("Task not found"));

        Sprint sprint = sprintRepository.findById(task.getSprintId())
                .orElseThrow(() -> new RuntimeException("Sprint not found"));

        Team team = teamRepository.findById(sprint.getTeamId())
                .orElseThrow(() -> new RuntimeException("Team not found"));

        Company company = companyRepository.findById(team.getCompanyId())
                .orElseThrow(() -> new RuntimeException("Company not found"));

        Repository repo = null;
        Product product = null;

        if (task.getRepositoryId() != null) {
            repo = repositoryRepository.findById(task.getRepositoryId()).orElse(null);
            if (repo != null) {
                product = productRepository.findById(repo.getProductId()).orElse(null);
            }
        }

        return new WorkspaceResponse(
                new WorkspaceResponse.CompanyWorkspaceDTO(
                        company.getName(),
                        team.getName()
                ),
                product != null ? new WorkspaceResponse.ProductWorkspaceDTO(product.getName(), product.getDescription()) : null,
                repo != null ? new WorkspaceResponse.RepositoryWorkspaceDTO(repo.getName(), repo.getLanguage(), repo.getFramework()) : null,
                new WorkspaceResponse.TaskWorkspaceDTO(
                        task.getTitle(),
                        task.getPriority(),
                        task.getDifficulty(),
                        task.getProblemStatement(),
                        task.getTechnicalContext(),
                        task.getAcceptanceCriteria(),
                        task.getEngineeringNotes()
                )
        );
    }
}

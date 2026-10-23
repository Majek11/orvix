package com.orvix.api.simulation.assignment.service;

import com.orvix.api.simulation.assignment.dto.SimulationResponse;
import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.sprint.entity.Sprint;
import com.orvix.api.simulation.sprint.repository.SprintRepository;
import com.orvix.api.simulation.task.entity.Task;
import com.orvix.api.simulation.task.repository.TaskRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;

@Service
public class SimulationService {

    private final EngineerAssignmentRepository assignmentRepository;
    private final TaskRepository taskRepository;
    private final SprintRepository sprintRepository;
    private final TeamRepository teamRepository;
    private final CompanyRepository companyRepository;
    private final com.orvix.api.simulation.work.repository.WorkAssignmentRepository workAssignmentRepository;

    public SimulationService(EngineerAssignmentRepository assignmentRepository,
                             TaskRepository taskRepository,
                             SprintRepository sprintRepository,
                             TeamRepository teamRepository,
                             CompanyRepository companyRepository,
                             com.orvix.api.simulation.work.repository.WorkAssignmentRepository workAssignmentRepository) {
        this.assignmentRepository = assignmentRepository;
        this.taskRepository = taskRepository;
        this.sprintRepository = sprintRepository;
        this.teamRepository = teamRepository;
        this.companyRepository = companyRepository;
        this.workAssignmentRepository = workAssignmentRepository;
    }

    @Transactional(readOnly = true)
    public SimulationResponse getOrCreateSimulation(UUID userId) {
        EngineerAssignment assignment = assignmentRepository.findActiveByUserId(userId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "No active simulation assignment found. Please enter a simulation first."));

        if (assignment.getWorkAssignmentId() != null) {
            com.orvix.api.simulation.work.entity.WorkAssignment wa = workAssignmentRepository.findById(assignment.getWorkAssignmentId())
                    .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Work assignment not found"));
            
            Sprint sprint = sprintRepository.findById(wa.getSprintId())
                    .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Sprint not found"));
                    
            Team team = teamRepository.findById(sprint.getTeamId())
                    .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Team not found"));
                    
            Company company = companyRepository.findById(team.getCompanyId())
                    .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Company not found"));

            return new SimulationResponse(
                    new SimulationResponse.CompanyDTO(company.getName(), company.getIndustry()),
                    new SimulationResponse.TeamDTO(team.getName()),
                    new SimulationResponse.SprintDTO(sprint.getTitle(), sprint.getGoal()),
                    new SimulationResponse.AssignmentDTO(wa.getTitle(), wa.getDifficulty())
            );
        } else {
            Task task = taskRepository.findById(assignment.getTaskId())
                    .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Task not found"));
                    
            Sprint sprint = sprintRepository.findById(task.getSprintId())
                    .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Sprint not found"));
                    
            Team team = teamRepository.findById(sprint.getTeamId())
                    .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Team not found"));
                    
            Company company = companyRepository.findById(team.getCompanyId())
                    .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Company not found"));

            return new SimulationResponse(
                    new SimulationResponse.CompanyDTO(company.getName(), company.getIndustry()),
                    new SimulationResponse.TeamDTO(team.getName()),
                    new SimulationResponse.SprintDTO(sprint.getTitle(), sprint.getGoal()),
                    new SimulationResponse.AssignmentDTO(task.getTitle(), task.getDifficulty())
            );
        }
    }
}

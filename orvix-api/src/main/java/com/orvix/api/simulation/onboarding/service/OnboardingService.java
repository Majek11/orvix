package com.orvix.api.simulation.onboarding.service;

import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.catalog.entity.CompanyEnrollment;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.onboarding.dto.OnboardingRequest;
import com.orvix.api.simulation.onboarding.dto.OnboardingResultResponse;
import com.orvix.api.simulation.onboarding.entity.EngineerProfile;
import com.orvix.api.simulation.onboarding.repository.EngineerProfileRepository;
import com.orvix.api.simulation.sprint.entity.Sprint;
import com.orvix.api.simulation.sprint.repository.SprintRepository;
import com.orvix.api.simulation.task.entity.Task;
import com.orvix.api.simulation.task.repository.TaskRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

@Service
public class OnboardingService {

    private final EngineerProfileRepository profileRepository;
    private final CompanyRepository companyRepository;
    private final CompanyEnrollmentRepository enrollmentRepository;
    private final EngineerAssignmentRepository assignmentRepository;
    private final TaskRepository taskRepository;
    private final SprintRepository sprintRepository;
    private final TeamRepository teamRepository;
    private final TimelineService timelineService;

    public OnboardingService(EngineerProfileRepository profileRepository,
                             CompanyRepository companyRepository,
                             CompanyEnrollmentRepository enrollmentRepository,
                             EngineerAssignmentRepository assignmentRepository,
                             TaskRepository taskRepository,
                             SprintRepository sprintRepository,
                             TeamRepository teamRepository,
                             TimelineService timelineService) {
        this.profileRepository = profileRepository;
        this.companyRepository = companyRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.assignmentRepository = assignmentRepository;
        this.taskRepository = taskRepository;
        this.sprintRepository = sprintRepository;
        this.teamRepository = teamRepository;
        this.timelineService = timelineService;
    }

    @Transactional
    public OnboardingResultResponse processOnboarding(UUID userId, OnboardingRequest request) {
        if (profileRepository.findByUserId(userId).isPresent()) {
            throw new RuntimeException("Profile already exists");
        }

        // 1. Build Engineering Profile
        EngineerProfile profile = new EngineerProfile(
                UUID.randomUUID(),
                userId,
                request.experienceLevel(),
                request.technologies(),
                request.interests(),
                request.industries(),
                LocalDateTime.now()
        );
        profileRepository.save(profile);
        timelineService.recordEvent(userId, "COMPLETED_ONBOARDING", profile.getId());

        // 2. Recommend Company
        List<Company> allCompanies = companyRepository.findAll();
        Company recommendedCompany = allCompanies.stream()
                .max(Comparator.comparingInt(c -> {
                    int score = 0;
                    if (request.industries() != null && request.industries().contains(c.getIndustry())) {
                        score += 10;
                    }
                    return score;
                }))
                .orElseThrow(() -> new RuntimeException("No companies available"));

        // 3. Determine Role
        String role = switch (request.experienceLevel().toLowerCase()) {
            case "advanced" -> "Senior Backend Engineer";
            case "intermediate" -> "Mid-Level Backend Engineer";
            default -> "Junior Backend Engineer";
        };

        // 4. Enroll in Company
        CompanyEnrollment enrollment = new CompanyEnrollment(
                UUID.randomUUID(),
                userId,
                recommendedCompany.getId(),
                role,
                LocalDateTime.now()
        );
        enrollmentRepository.save(enrollment);
        timelineService.recordEvent(userId, "JOINED_COMPANY", recommendedCompany.getId());

        // 5. Assign Sprint & Task
        Task availableTask = taskRepository.findFirstAvailableTaskByCompanyId(recommendedCompany.getId(), "AVAILABLE")
                .orElseThrow(() -> new RuntimeException("No available tasks for this company"));

        availableTask.setStatus("ASSIGNED");
        taskRepository.save(availableTask);

        EngineerAssignment assignment = new EngineerAssignment(
                UUID.randomUUID(),
                userId,
                availableTask.getId(),
                "ACTIVE",
                LocalDateTime.now()
        );
        assignmentRepository.save(assignment);

        // Fetch display context
        Sprint sprint = sprintRepository.findById(availableTask.getSprintId())
                .orElseThrow(() -> new RuntimeException("Sprint not found"));
        Team team = teamRepository.findById(sprint.getTeamId())
                .orElseThrow(() -> new RuntimeException("Team not found"));

        return new OnboardingResultResponse(
                recommendedCompany.getName(),
                role,
                team.getName(),
                sprint.getTitle()
        );
    }
    
    @Transactional(readOnly = true)
    public boolean hasCompletedOnboarding(UUID userId) {
        return profileRepository.findByUserId(userId).isPresent();
    }
}

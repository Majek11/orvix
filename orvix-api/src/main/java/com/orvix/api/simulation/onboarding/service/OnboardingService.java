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
import com.orvix.api.simulation.repository.entity.Repository;
import com.orvix.api.simulation.repository.repository.RepositoryRepository;
import com.orvix.api.simulation.sprint.entity.Sprint;
import com.orvix.api.simulation.sprint.repository.SprintRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import com.orvix.api.timeline.service.TimelineService;
import com.orvix.api.audit.service.AuditService;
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
    private final WorkAssignmentRepository workAssignmentRepository;
    private final SprintRepository sprintRepository;
    private final TeamRepository teamRepository;
    private final TimelineService timelineService;
    private final RepositoryRepository repositoryRepository;
    private final AuditService auditService;

    public OnboardingService(EngineerProfileRepository profileRepository,
                             CompanyRepository companyRepository,
                             CompanyEnrollmentRepository enrollmentRepository,
                             EngineerAssignmentRepository assignmentRepository,
                             WorkAssignmentRepository workAssignmentRepository,
                             SprintRepository sprintRepository,
                             TeamRepository teamRepository,
                             TimelineService timelineService,
                             RepositoryRepository repositoryRepository,
                             AuditService auditService) {
        this.profileRepository = profileRepository;
        this.companyRepository = companyRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.assignmentRepository = assignmentRepository;
        this.workAssignmentRepository = workAssignmentRepository;
        this.sprintRepository = sprintRepository;
        this.teamRepository = teamRepository;
        this.timelineService = timelineService;
        this.repositoryRepository = repositoryRepository;
        this.auditService = auditService;
    }

    @Transactional
    public OnboardingResultResponse processOnboarding(UUID userId, OnboardingRequest request) {
        if (profileRepository.findByUserId(userId).isPresent()) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "Profile already exists");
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
        // Only companies ready for engineers: published, with at least one published ticket.
        List<Company> allCompanies = companyRepository.findAll().stream()
                .filter(c -> "PUBLISHED".equals(c.getPublication()))
                .filter(c -> workAssignmentRepository.existsPublishedTicketForCompany(c.getId()))
                .toList();
        // The industry the engineer chose decides first; their technologies break ties (one point per
        // matching repository, capped so a company with many repositories can't outvote the industry).
        Company recommendedCompany = allCompanies.stream()
                .max(Comparator.comparingInt((Company c) -> {
                    int score = 0;
                    if (request.industries() != null && request.industries().contains(c.getIndustry())) {
                        score += 30;
                    }
                    List<Repository> repos = repositoryRepository.findByCompanyId(c.getId());
                    long matching = repos.stream().filter(repo -> matchesTech(request.technologies(), repo)).count();
                    score += (int) Math.min(matching, 2) * 10;
                    return score;
                }).thenComparing(Company::getName, Comparator.reverseOrder()))
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "No companies available"));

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
        auditService.logEvent(userId, "Company Assigned", null, null);

        // 5. Assign Sprint & Work Assignment
        WorkAssignment availableTask = workAssignmentRepository.findFirstUnassignedWorkAssignmentForUser(recommendedCompany.getId(), userId)
                .orElseGet(() -> workAssignmentRepository.findFirstAvailableWorkAssignmentByCompanyId(recommendedCompany.getId(), "AVAILABLE")
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "No available work assignments for this company")));

        // Shared catalogue row: per-user progress lives on EngineerAssignment, not here.

        EngineerAssignment assignment = new EngineerAssignment(
                UUID.randomUUID(),
                userId,
                null,
                availableTask.getId(),
                "ACTIVE",
                LocalDateTime.now()
        );
        assignmentRepository.save(assignment);
        auditService.logEvent(userId, "Work Started", null, null);

        // Fetch display context
        Sprint sprint = sprintRepository.findById(availableTask.getSprintId())
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Sprint not found"));
        Team team = teamRepository.findById(sprint.getTeamId())
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Team not found"));

        return new OnboardingResultResponse(
                recommendedCompany.getName(),
                role,
                team.getName(),
                sprint.getTitle(),
                recommendedCompany.getBrandColor(),
                recommendedCompany.getTagline()
        );
    }
    
    @Transactional(readOnly = true)
    public boolean hasCompletedOnboarding(UUID userId) {
        return profileRepository.findByUserId(userId).isPresent();
    }

    private boolean matchesTech(List<String> requestedTechs, Repository repo) {
        if (requestedTechs == null || requestedTechs.isEmpty()) return false;
        String lang = repo.getLanguage() != null ? repo.getLanguage().toLowerCase() : "";
        String fw = repo.getFramework() != null ? repo.getFramework().toLowerCase() : "";
        
        for (String tech : requestedTechs) {
            String t = tech.toLowerCase();
            if (lang.contains(t) || fw.contains(t) || t.contains(lang) || t.contains(fw)) return true;
            if ((t.contains("node") || t.contains("typescript") || t.contains("javascript") || t.contains("js")) && 
                (lang.contains("node") || lang.contains("typescript") || lang.contains("javascript") || lang.contains("js"))) {
                return true;
            }
        }
        return false;
    }
}

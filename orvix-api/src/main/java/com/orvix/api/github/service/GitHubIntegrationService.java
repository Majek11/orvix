package com.orvix.api.github.service;

import com.orvix.api.audit.service.AuditService;
import com.orvix.api.github.dto.*;
import com.orvix.api.github.entity.*;
import com.orvix.api.github.repository.*;
import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class GitHubIntegrationService {

    private static final Pattern PR_URL_PATTERN = Pattern.compile("https?://github\\.com/([^/]+)/([^/]+)/pull/(\\d+)/?");

    private final GitHubOAuthService oauthService;
    private final GitHubApiClient gitHubApiClient;
    private final GitHubConnectionRepository connectionRepository;
    private final GitHubRepositoryRepository repositoryRepository;
    private final WorkRepositoryLinkRepository linkRepository;
    private final GitHubPullRequestRepository pullRequestRepository;
    private final EngineerAssignmentRepository assignmentRepository;
    private final WorkAssignmentRepository workAssignmentRepository;
    private final TimelineService timelineService;
    private final AuditService auditService;

    public GitHubIntegrationService(GitHubOAuthService oauthService,
                                    GitHubApiClient gitHubApiClient,
                                    GitHubConnectionRepository connectionRepository,
                                    GitHubRepositoryRepository repositoryRepository,
                                    WorkRepositoryLinkRepository linkRepository,
                                    GitHubPullRequestRepository pullRequestRepository,
                                    EngineerAssignmentRepository assignmentRepository,
                                    WorkAssignmentRepository workAssignmentRepository,
                                    TimelineService timelineService,
                                    AuditService auditService) {
        this.oauthService = oauthService;
        this.gitHubApiClient = gitHubApiClient;
        this.connectionRepository = connectionRepository;
        this.repositoryRepository = repositoryRepository;
        this.linkRepository = linkRepository;
        this.pullRequestRepository = pullRequestRepository;
        this.assignmentRepository = assignmentRepository;
        this.workAssignmentRepository = workAssignmentRepository;
        this.timelineService = timelineService;
        this.auditService = auditService;
    }

    @Transactional
    public List<GitHubRepoDTO> getUserRepositories(UUID userId) {
        GitHubConnection conn = connectionRepository.findByUserId(userId)
            .orElseThrow(() -> new IllegalStateException("GitHub account is not connected."));

        String token = oauthService.getDecryptedToken(userId);
        List<GitHubApiClient.GitHubUserRepo> apiRepos = gitHubApiClient.fetchUserRepositories(token);

        List<GitHubRepoDTO> dtos = new ArrayList<>();
        for (GitHubApiClient.GitHubUserRepo apiRepo : apiRepos) {
            Optional<GitHubRepositoryEntity> existing = repositoryRepository
                .findByConnectionIdAndFullName(conn.getId(), apiRepo.fullName());

            GitHubRepositoryEntity entity;
            if (existing.isPresent()) {
                entity = existing.get();
            } else {
                entity = new GitHubRepositoryEntity(
                    UUID.randomUUID(),
                    conn.getId(),
                    apiRepo.id(),
                    apiRepo.name(),
                    apiRepo.fullName(),
                    apiRepo.owner(),
                    apiRepo.defaultBranch(),
                    apiRepo.isPrivate(),
                    apiRepo.htmlUrl(),
                    OffsetDateTime.now()
                );
                entity = repositoryRepository.save(entity);
            }

            dtos.add(new GitHubRepoDTO(
                entity.getId(),
                entity.getGithubRepoId(),
                entity.getName(),
                entity.getFullName(),
                entity.getOwner(),
                entity.getDefaultBranch(),
                entity.isPrivate(),
                entity.getHtmlUrl(),
                entity.getLastActivityAt()
            ));
        }

        return dtos;
    }

    @Transactional
    public WorkStateResponse connectRepositoryToAssignment(UUID userId, UUID assignmentId, String repoFullName) {
        GitHubConnection conn = connectionRepository.findByUserId(userId)
            .orElseThrow(() -> new IllegalStateException("GitHub account is not connected."));

        EngineerAssignment assignment = assignmentRepository.findById(assignmentId)
            .orElseThrow(() -> new IllegalArgumentException("Assignment not found: " + assignmentId));

        if (!assignment.getUserId().equals(userId)) {
            throw new IllegalArgumentException("Unauthorized: Assignment does not belong to user.");
        }

        // Get repository entity from DB or fetch from API
        GitHubRepositoryEntity repoEntity = repositoryRepository
            .findByConnectionIdAndFullName(conn.getId(), repoFullName)
            .orElseGet(() -> {
                String token = oauthService.getDecryptedToken(userId);
                List<GitHubApiClient.GitHubUserRepo> apiRepos = gitHubApiClient.fetchUserRepositories(token);
                GitHubApiClient.GitHubUserRepo found = apiRepos.stream()
                    .filter(r -> r.fullName().equalsIgnoreCase(repoFullName))
                    .findFirst()
                    .orElseThrow(() -> new IllegalArgumentException("Repository not found or accessible: " + repoFullName));

                GitHubRepositoryEntity newEntity = new GitHubRepositoryEntity(
                    UUID.randomUUID(),
                    conn.getId(),
                    found.id(),
                    found.name(),
                    found.fullName(),
                    found.owner(),
                    found.defaultBranch(),
                    found.isPrivate(),
                    found.htmlUrl(),
                    OffsetDateTime.now()
                );
                return repositoryRepository.save(newEntity);
            });

        // Determine recommended branch name
        String workTitle = "feature";
        if (assignment.getWorkAssignmentId() != null) {
            WorkAssignment work = workAssignmentRepository.findById(assignment.getWorkAssignmentId()).orElse(null);
            if (work != null && work.getTitle() != null) {
                workTitle = slugify(work.getTitle());
            }
        }
        String recommendedBranch = "feature/" + workTitle;

        // Create or update link
        Optional<WorkRepositoryLink> existingLink = linkRepository.findByAssignmentId(assignmentId);
        WorkRepositoryLink link;
        if (existingLink.isPresent()) {
            link = existingLink.get();
            link.setWorkState(WorkState.REPOSITORY_CONNECTED);
        } else {
            link = new WorkRepositoryLink(
                UUID.randomUUID(),
                assignmentId,
                repoEntity.getId(),
                WorkState.REPOSITORY_CONNECTED,
                recommendedBranch
            );
        }
        WorkRepositoryLink savedLink = linkRepository.save(link);

        // Timeline & Audit
        timelineService.recordEvent(userId, "CONNECTED_REPOSITORY", savedLink.getId());
        auditService.logEvent(userId, "GITHUB_REPO_CONNECTED", "Connected repository " + repoFullName + " to assignment");

        return buildWorkStateResponse(savedLink, repoEntity, null);
    }

    @Transactional
    public WorkStateResponse submitPullRequest(UUID userId, UUID assignmentId, String prUrl) {
        GitHubConnection conn = connectionRepository.findByUserId(userId)
            .orElseThrow(() -> new IllegalStateException("GitHub account is not connected."));

        EngineerAssignment assignment = assignmentRepository.findById(assignmentId)
            .orElseThrow(() -> new IllegalArgumentException("Assignment not found: " + assignmentId));

        if (!assignment.getUserId().equals(userId)) {
            throw new IllegalArgumentException("Unauthorized: Assignment does not belong to user.");
        }

        WorkRepositoryLink link = linkRepository.findByAssignmentId(assignmentId)
            .orElseThrow(() -> new IllegalStateException("No repository connected to this assignment yet."));

        GitHubRepositoryEntity repoEntity = repositoryRepository.findById(link.getGithubRepositoryId())
            .orElseThrow(() -> new IllegalStateException("Connected repository record missing."));

        // Parse PR URL
        Matcher matcher = PR_URL_PATTERN.matcher(prUrl.trim());
        if (!matcher.matches()) {
            throw new IllegalArgumentException("Invalid GitHub Pull Request URL format. Expected: https://github.com/owner/repo/pull/42");
        }

        String owner = matcher.group(1);
        String repoName = matcher.group(2);
        int prNumber = Integer.parseInt(matcher.group(3));
        String parsedFullName = owner + "/" + repoName;

        // 1. Verify PR belongs to the connected repository
        if (!parsedFullName.equalsIgnoreCase(repoEntity.getFullName())) {
            throw new IllegalArgumentException(String.format(
                "PR repository (%s) does not match the connected repository (%s).",
                parsedFullName, repoEntity.getFullName()
            ));
        }

        // 2. Fetch PR details from GitHub API
        String token = oauthService.getDecryptedToken(userId);
        GitHubApiClient.GitHubPRDetails prDetails = gitHubApiClient.fetchPullRequest(token, owner, repoName, prNumber);

        // 3. Validation: Check PR author matches engineer's GitHub username
        if (!prDetails.authorLogin().equalsIgnoreCase(conn.getGithubUsername())) {
            throw new IllegalArgumentException(String.format(
                "PR author (@%s) does not match your connected GitHub account (@%s). You can only submit your own Pull Requests.",
                prDetails.authorLogin(), conn.getGithubUsername()
            ));
        }

        // 4. Save or update Pull Request entity
        Optional<GitHubPullRequestEntity> existingPr = pullRequestRepository.findByWorkRepositoryLinkId(link.getId());
        GitHubPullRequestEntity prEntity;

        if (existingPr.isPresent()) {
            prEntity = existingPr.get();
            prEntity.setStatus(prDetails.state().toUpperCase());
        } else {
            prEntity = new GitHubPullRequestEntity(
                UUID.randomUUID(),
                link.getId(),
                prDetails.id(),
                prDetails.number(),
                prDetails.title(),
                prDetails.body(),
                prDetails.htmlUrl(),
                prDetails.sourceBranch(),
                prDetails.targetBranch(),
                prDetails.authorLogin(),
                prDetails.state().toUpperCase(),
                OffsetDateTime.now(),
                OffsetDateTime.now()
            );
        }
        GitHubPullRequestEntity savedPr = pullRequestRepository.save(prEntity);

        // 5. Transition Work State to UNDER_REVIEW
        link.setWorkState(WorkState.UNDER_REVIEW);
        linkRepository.save(link);

        // 6. Log Timeline & Audit
        timelineService.recordEvent(userId, "SUBMITTED_PULL_REQUEST", savedPr.getId());
        auditService.logEvent(userId, "GITHUB_PR_SUBMITTED", "Submitted PR #" + prNumber + " (" + prDetails.title() + ")");

        return buildWorkStateResponse(link, repoEntity, savedPr);
    }

    @Transactional(readOnly = true)
    public WorkStateResponse getWorkState(UUID userId, UUID assignmentId) {
        EngineerAssignment assignment = assignmentRepository.findById(assignmentId)
            .orElseThrow(() -> new IllegalArgumentException("Assignment not found: " + assignmentId));

        if (!assignment.getUserId().equals(userId)) {
            throw new IllegalArgumentException("Unauthorized: Assignment does not belong to user.");
        }

        Optional<WorkRepositoryLink> linkOpt = linkRepository.findByAssignmentId(assignmentId);
        if (linkOpt.isEmpty()) {
            return new WorkStateResponse(
                assignmentId,
                WorkState.ASSIGNED,
                null,
                null,
                null,
                null
            );
        }

        WorkRepositoryLink link = linkOpt.get();
        GitHubRepositoryEntity repoEntity = repositoryRepository.findById(link.getGithubRepositoryId()).orElse(null);
        GitHubPullRequestEntity prEntity = pullRequestRepository.findByWorkRepositoryLinkId(link.getId()).orElse(null);

        return buildWorkStateResponse(link, repoEntity, prEntity);
    }

    private WorkStateResponse buildWorkStateResponse(WorkRepositoryLink link,
                                                      GitHubRepositoryEntity repoEntity,
                                                      GitHubPullRequestEntity prEntity) {
        GitHubRepoDTO repoDto = null;
        if (repoEntity != null) {
            repoDto = new GitHubRepoDTO(
                repoEntity.getId(),
                repoEntity.getGithubRepoId(),
                repoEntity.getName(),
                repoEntity.getFullName(),
                repoEntity.getOwner(),
                repoEntity.getDefaultBranch(),
                repoEntity.isPrivate(),
                repoEntity.getHtmlUrl(),
                repoEntity.getLastActivityAt()
            );
        }

        WorkStateResponse.GitHubPRDTO prDto = null;
        if (prEntity != null) {
            prDto = new WorkStateResponse.GitHubPRDTO(
                prEntity.getGithubPrId(),
                prEntity.getPrNumber(),
                prEntity.getTitle(),
                prEntity.getDescription(),
                prEntity.getHtmlUrl(),
                prEntity.getSourceBranch(),
                prEntity.getTargetBranch(),
                prEntity.getAuthorUsername(),
                prEntity.getStatus()
            );
        }

        String checkoutCommand = link.getRecommendedBranch() != null
            ? "git checkout -b " + link.getRecommendedBranch()
            : null;

        return new WorkStateResponse(
            link.getAssignmentId(),
            link.getWorkState(),
            repoDto,
            link.getRecommendedBranch(),
            checkoutCommand,
            prDto
        );
    }

    private String slugify(String title) {
        return title.toLowerCase()
            .replaceAll("[^a-z0-9\\s-]", "")
            .replaceAll("\\s+", "-")
            .replaceAll("-+", "-");
    }
}

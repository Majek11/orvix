package com.orvix.api.starter;

import com.orvix.api.github.entity.GitHubConnection;
import com.orvix.api.github.entity.GitHubRepositoryEntity;
import com.orvix.api.github.entity.WorkRepositoryLink;
import com.orvix.api.github.repository.GitHubConnectionRepository;
import com.orvix.api.github.repository.GitHubRepositoryRepository;
import com.orvix.api.github.repository.WorkRepositoryLinkRepository;
import com.orvix.api.github.service.GitHubApiClient;
import com.orvix.api.github.service.GitHubIntegrationService;
import com.orvix.api.github.service.GitHubOAuthService;
import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.repository.entity.Repository;
import com.orvix.api.simulation.repository.repository.RepositoryRepository;
import com.orvix.api.simulation.sprint.repository.SprintRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.repository.AcceptanceCriteriaRepository;
import com.orvix.api.simulation.work.repository.CompletionRequirementRepository;
import com.orvix.api.simulation.work.repository.EngineeringNoteRepository;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Starter repositories: creates a ticket's starter in the engineer's GitHub account (one commit, see
 * {@link StarterGenerator}), links it to the ticket, and reports the latest "Orvix checks" run per
 * criterion. Checks are read from GitHub on request with the engineer's own token, so no webhooks are
 * needed.
 */
@Service
public class StarterService {

    private static final Logger log = LoggerFactory.getLogger(StarterService.class);
    private static final Pattern CRITERION = Pattern.compile("^Criterion (\\d+): (.*)$");

    public record CheckStep(String kind, Integer criterion, String name, String status, String conclusion) {}

    public record Checks(String status, String conclusion, String branch, String commit, String runUrl, String updatedAt,
                         int criteriaPassed, int criteriaTotal, List<CheckStep> steps) {}

    public record RepositoryInfo(String fullName, String htmlUrl, String cloneUrl) {}

    /**
     * githubConnected / workflowPermission: whether a starter can be created. language: the template the
     * ticket gets. checks: null until a repository is linked; status NO_RUNS until the first push runs.
     */
    public record StarterStatus(boolean githubConnected, boolean workflowPermission, String language, RepositoryInfo repository,
                                Checks checks) {}

    private final EngineerAssignmentRepository assignmentRepository;
    private final WorkAssignmentRepository ticketRepository;
    private final AcceptanceCriteriaRepository criteriaRepository;
    private final EngineeringNoteRepository noteRepository;
    private final CompletionRequirementRepository requirementRepository;
    private final SprintRepository sprintRepository;
    private final TeamRepository teamRepository;
    private final CompanyRepository companyRepository;
    private final RepositoryRepository simRepositoryRepository;
    private final GitHubConnectionRepository connectionRepository;
    private final GitHubRepositoryRepository githubRepositoryRepository;
    private final WorkRepositoryLinkRepository linkRepository;
    private final GitHubOAuthService oauthService;
    private final GitHubApiClient gitHub;
    private final GitHubIntegrationService integrationService;
    private final TimelineService timelineService;

    public StarterService(EngineerAssignmentRepository assignmentRepository, WorkAssignmentRepository ticketRepository,
                          AcceptanceCriteriaRepository criteriaRepository, EngineeringNoteRepository noteRepository,
                          CompletionRequirementRepository requirementRepository, SprintRepository sprintRepository,
                          TeamRepository teamRepository, CompanyRepository companyRepository, RepositoryRepository simRepositoryRepository,
                          GitHubConnectionRepository connectionRepository, GitHubRepositoryRepository githubRepositoryRepository,
                          WorkRepositoryLinkRepository linkRepository, GitHubOAuthService oauthService, GitHubApiClient gitHub,
                          GitHubIntegrationService integrationService, TimelineService timelineService) {
        this.assignmentRepository = assignmentRepository;
        this.ticketRepository = ticketRepository;
        this.criteriaRepository = criteriaRepository;
        this.noteRepository = noteRepository;
        this.requirementRepository = requirementRepository;
        this.sprintRepository = sprintRepository;
        this.teamRepository = teamRepository;
        this.companyRepository = companyRepository;
        this.simRepositoryRepository = simRepositoryRepository;
        this.connectionRepository = connectionRepository;
        this.githubRepositoryRepository = githubRepositoryRepository;
        this.linkRepository = linkRepository;
        this.oauthService = oauthService;
        this.gitHub = gitHub;
        this.integrationService = integrationService;
        this.timelineService = timelineService;
    }

    public StarterStatus status(UUID userId) {
        EngineerAssignment assignment = activeAssignment(userId);
        WorkAssignment ticket = ticket(assignment);
        Optional<GitHubConnection> conn = connectionRepository.findByUserId(userId);
        Repository simRepo = simRepositoryRepository.findById(ticket.getRepositoryId()).orElse(null);
        String language = StarterLanguage.detect(simRepo == null ? null : simRepo.getLanguage(), simRepo == null ? null : simRepo.getFramework()).label();

        Optional<GitHubRepositoryEntity> linked = linkRepository.findByAssignmentId(assignment.getId())
                .flatMap(l -> githubRepositoryRepository.findById(l.getGithubRepositoryId()));
        RepositoryInfo repo = linked.map(r -> new RepositoryInfo(r.getFullName(), r.getHtmlUrl(), "https://github.com/" + r.getFullName() + ".git"))
                .orElse(null);
        Checks checks = null;
        if (linked.isPresent() && conn.isPresent()) {
            checks = checks(userId, linked.get(), criteriaRepository.findByWorkAssignmentIdOrderBySortOrderAsc(ticket.getId()).size());
        }
        return new StarterStatus(conn.isPresent(), conn.map(StarterService::hasWorkflowScope).orElse(false), language, repo, checks);
    }

    /** Creates the starter repository for the engineer's current ticket and links it to the ticket. */
    public StarterStatus create(UUID userId, boolean isPrivate) {
        EngineerAssignment assignment = activeAssignment(userId);
        if (linkRepository.findByAssignmentId(assignment.getId()).isPresent()) {
            throw new StarterException(HttpStatus.CONFLICT, "STARTER_EXISTS", "This ticket already has a repository.");
        }
        GitHubConnection conn = connectionRepository.findByUserId(userId)
                .orElseThrow(() -> new StarterException(HttpStatus.CONFLICT, "GITHUB_NOT_CONNECTED", "Connect your GitHub account first."));
        if (!hasWorkflowScope(conn)) {
            throw reconnect();
        }
        WorkAssignment ticket = ticket(assignment);
        StarterGenerator.Spec spec = spec(ticket);
        Map<String, String> files = StarterGenerator.generate(spec);
        String token = oauthService.getDecryptedToken(userId);

        GitHubApiClient.CreatedRepository created = null;
        String base = repoName(ticket.getTitle());
        for (int n = 1; n <= 5 && created == null; n++) {
            String name = n == 1 ? base : base + "-" + n;
            try {
                created = gitHub.createRepository(token, name, "Orvix starter: " + StarterGenerator.oneLine(ticket.getTitle()), isPrivate);
            } catch (GitHubApiClient.RepositoryNameTakenException taken) {
                // try the next suffix
            } catch (RuntimeException e) {
                log.warn("Starter repository creation failed for user [{}]: {}", userId, e.getClass().getSimpleName());
                throw new StarterException(HttpStatus.BAD_GATEWAY, "GITHUB_ERROR", "GitHub didn't create the repository. Try again in a moment.");
            }
        }
        if (created == null) {
            throw new StarterException(HttpStatus.CONFLICT, "GITHUB_ERROR", "You already have repositories called " + base + "; rename one and try again.");
        }
        try {
            gitHub.commitFiles(token, created.owner(), created.name(), created.defaultBranch(), files,
                    "Orvix starter for " + StarterGenerator.oneLine(ticket.getTitle()));
        } catch (GitHubApiClient.WorkflowPermissionException e) {
            throw reconnect();
        } catch (RuntimeException e) {
            log.warn("Starter commit failed for user [{}] repo {}: {}", userId, created.fullName(), e.getClass().getSimpleName());
            throw new StarterException(HttpStatus.BAD_GATEWAY, "GITHUB_ERROR",
                    "The repository " + created.fullName() + " was created but the starter files couldn't be added. Delete it on GitHub and try again.");
        }

        GitHubApiClient.CreatedRepository repo = created;
        GitHubRepositoryEntity entity = githubRepositoryRepository.findByConnectionIdAndFullName(conn.getId(), repo.fullName())
                .orElseGet(() -> githubRepositoryRepository.save(new GitHubRepositoryEntity(UUID.randomUUID(), conn.getId(), repo.id(),
                        repo.name(), repo.fullName(), repo.owner(), repo.defaultBranch(), repo.isPrivate(), repo.htmlUrl(),
                        OffsetDateTime.now())));
        integrationService.connectRepositoryToAssignment(userId, assignment.getId(), entity.getFullName());
        timelineService.recordEvent(userId, "CREATED_STARTER_REPOSITORY", assignment.getId());
        return status(userId);
    }

    // ── checks ───────────────────────────────────────────────────────────────

    private Checks checks(UUID userId, GitHubRepositoryEntity repo, int criteriaTotal) {
        try {
            String token = oauthService.getDecryptedToken(userId);
            Optional<GitHubApiClient.WorkflowRun> latest = gitHub.listWorkflowRuns(token, repo.getOwner(), repo.getName()).stream()
                    .filter(r -> StarterGenerator.WORKFLOW_NAME.equals(r.name()))
                    .findFirst();
            if (latest.isEmpty()) {
                return new Checks("NO_RUNS", null, null, null, null, null, 0, criteriaTotal, List.of());
            }
            GitHubApiClient.WorkflowRun run = latest.get();
            List<CheckStep> steps = new ArrayList<>();
            int passed = 0;
            for (GitHubApiClient.RunStep s : gitHub.listRunSteps(token, repo.getOwner(), repo.getName(), run.id())) {
                Matcher m = CRITERION.matcher(s.name() == null ? "" : s.name());
                if (m.matches()) {
                    if ("success".equals(s.conclusion())) passed++;
                    steps.add(new CheckStep("CRITERION", Integer.parseInt(m.group(1)), m.group(2), s.status(), s.conclusion()));
                } else if ("Build".equals(s.name())) {
                    steps.add(new CheckStep("BUILD", null, s.name(), s.status(), s.conclusion()));
                } else if ("Health check".equals(s.name())) {
                    steps.add(new CheckStep("HEALTH", null, s.name(), s.status(), s.conclusion()));
                }
            }
            String status = "completed".equals(run.status()) ? "COMPLETED" : "queued".equals(run.status()) ? "QUEUED" : "IN_PROGRESS";
            return new Checks(status, run.conclusion(), run.headBranch(), run.headSha() == null ? null : run.headSha().substring(0, Math.min(7, run.headSha().length())),
                    run.htmlUrl(), run.updatedAt(), passed, criteriaTotal, steps);
        } catch (RuntimeException e) {
            log.warn("Reading checks for user [{}] repo {} failed: {}", userId, repo.getFullName(), e.getClass().getSimpleName());
            return new Checks("UNAVAILABLE", null, null, null, null, null, 0, criteriaTotal, List.of());
        }
    }

    // ── internals ────────────────────────────────────────────────────────────

    private StarterGenerator.Spec spec(WorkAssignment t) {
        Repository simRepo = simRepositoryRepository.findById(t.getRepositoryId()).orElse(null);
        Team team = sprintRepository.findById(t.getSprintId()).flatMap(s -> teamRepository.findById(s.getTeamId())).orElse(null);
        String company = team == null ? "the company" : companyRepository.findById(team.getCompanyId()).map(c -> c.getName()).orElse("the company");
        return new StarterGenerator.Spec(t.getTitle(), t.getDescription(), t.getBusinessContext(), t.getEngineeringContext(), t.getRequirements(),
                criteriaRepository.findByWorkAssignmentIdOrderBySortOrderAsc(t.getId()).stream().map(c -> c.getDescription()).toList(),
                noteRepository.findByWorkAssignmentIdOrderBySortOrderAsc(t.getId()).stream()
                        .map(n -> new StarterGenerator.Note(n.getAuthorRole(), n.getContent())).toList(),
                requirementRepository.findByWorkAssignmentId(t.getId()).stream().map(r -> r.getDescription()).toList(),
                company, team == null ? null : team.getName(), repoName(t.getTitle()),
                simRepo == null ? null : simRepo.getLanguage(), simRepo == null ? null : simRepo.getFramework(),
                t.getDifficulty(), t.getEstimatedMinutes());
    }

    /** "HLR-101: Validate GPS pings" -> "orvix-hlr-101-validate-gps-pings" (GitHub allows 100 chars; keep it readable). */
    static String repoName(String ticketTitle) {
        String slug = StarterGenerator.slug(ticketTitle);
        String name = "orvix-" + slug;
        if (name.length() > 60) name = name.substring(0, 60).replaceAll("-+$", "");
        return name;
    }

    private static boolean hasWorkflowScope(GitHubConnection c) {
        return c.getScope() != null && List.of(c.getScope().split("[,\\s]+")).contains("workflow");
    }

    private static StarterException reconnect() {
        return new StarterException(HttpStatus.CONFLICT, "GITHUB_RECONNECT",
                "Reconnect GitHub so Orvix can add the checks file (GitHub calls this the workflow permission).");
    }

    private EngineerAssignment activeAssignment(UUID userId) {
        return assignmentRepository.findActiveByUserId(userId)
                .orElseThrow(() -> new StarterException(HttpStatus.NOT_FOUND, "NO_TICKET", "You don't have a ticket yet."));
    }

    private WorkAssignment ticket(EngineerAssignment a) {
        if (a.getWorkAssignmentId() == null) {
            throw new StarterException(HttpStatus.NOT_FOUND, "NO_TICKET", "You don't have a ticket yet.");
        }
        return ticketRepository.findById(a.getWorkAssignmentId())
                .orElseThrow(() -> new StarterException(HttpStatus.NOT_FOUND, "NO_TICKET", "Your ticket no longer exists."));
    }
}

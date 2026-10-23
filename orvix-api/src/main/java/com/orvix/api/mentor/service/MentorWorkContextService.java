package com.orvix.api.mentor.service;

import com.orvix.api.engineering.review.entity.EngineeringReview;
import com.orvix.api.engineering.review.entity.EngineeringReviewFileComment;
import com.orvix.api.engineering.review.repository.EngineeringReviewFileCommentRepository;
import com.orvix.api.engineering.review.repository.EngineeringReviewRepository;
import com.orvix.api.github.entity.GitHubPullRequestEntity;
import com.orvix.api.github.entity.GitHubRepositoryEntity;
import com.orvix.api.github.entity.WorkRepositoryLink;
import com.orvix.api.github.repository.GitHubConnectionRepository;
import com.orvix.api.github.repository.GitHubPullRequestRepository;
import com.orvix.api.github.repository.GitHubRepositoryRepository;
import com.orvix.api.github.repository.WorkRepositoryLinkRepository;
import com.orvix.api.github.security.TokenEncryptionService;
import com.orvix.api.github.service.GitHubApiClient;
import com.orvix.api.github.service.GitHubApiClient.GitHubPRFile;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * The engineer's own work on an assignment, as text for the mentor: their pull request, its diff
 * (fetched from GitHub with their connected account) and the review feedback they received.
 *
 * <p>Repository links belong to an engineer's assignment (engineer_assignments), while mentor
 * sessions name the shared work assignment, so the link is resolved through the engineer's own
 * assignment. That also guarantees the mentor never sees another engineer's code.
 */
@Service
public class MentorWorkContextService {

    private static final Logger log = LoggerFactory.getLogger(MentorWorkContextService.class);

    static final int MAX_FILES = 50;
    static final int MAX_PATCH_CHARS_PER_FILE = 12_000;
    static final int MAX_DIFF_CHARS = 60_000;
    private static final Duration DIFF_CACHE_TTL = Duration.ofMinutes(2);
    private static final Duration GITHUB_TIMEOUT = Duration.ofSeconds(8);

    private record CachedDiff(Instant fetchedAt, String text) {}

    private final EngineerAssignmentRepository engineerAssignmentRepository;
    private final WorkRepositoryLinkRepository linkRepository;
    private final GitHubPullRequestRepository pullRequestRepository;
    private final GitHubRepositoryRepository repositoryRepository;
    private final GitHubConnectionRepository connectionRepository;
    private final TokenEncryptionService tokenEncryptionService;
    private final GitHubApiClient gitHubApiClient;
    private final EngineeringReviewRepository reviewRepository;
    private final EngineeringReviewFileCommentRepository fileCommentRepository;
    /** Diff text per pull request, so a conversation does not call GitHub on every message. */
    private final Map<UUID, CachedDiff> diffCache = new ConcurrentHashMap<>();

    public MentorWorkContextService(EngineerAssignmentRepository engineerAssignmentRepository,
                                    WorkRepositoryLinkRepository linkRepository,
                                    GitHubPullRequestRepository pullRequestRepository,
                                    GitHubRepositoryRepository repositoryRepository,
                                    GitHubConnectionRepository connectionRepository,
                                    TokenEncryptionService tokenEncryptionService,
                                    GitHubApiClient gitHubApiClient,
                                    EngineeringReviewRepository reviewRepository,
                                    EngineeringReviewFileCommentRepository fileCommentRepository) {
        this.engineerAssignmentRepository = engineerAssignmentRepository;
        this.linkRepository = linkRepository;
        this.pullRequestRepository = pullRequestRepository;
        this.repositoryRepository = repositoryRepository;
        this.connectionRepository = connectionRepository;
        this.tokenEncryptionService = tokenEncryptionService;
        this.gitHubApiClient = gitHubApiClient;
        this.reviewRepository = reviewRepository;
        this.fileCommentRepository = fileCommentRepository;
    }

    /** Context sections about the engineer's pull request and reviews; empty if they have none yet. */
    public String describe(UUID userId, UUID workAssignmentId) {
        Optional<WorkRepositoryLink> linkOpt = engineerAssignmentRepository.findActiveByUserId(userId)
                .filter(ea -> workAssignmentId.equals(ea.getWorkAssignmentId()))
                .flatMap(ea -> linkRepository.findByAssignmentId(ea.getId()));
        if (linkOpt.isEmpty()) return "";
        WorkRepositoryLink link = linkOpt.get();

        StringBuilder out = new StringBuilder();
        GitHubRepositoryEntity repo = repositoryRepository.findById(link.getGithubRepositoryId()).orElse(null);
        Optional<GitHubPullRequestEntity> prOpt = pullRequestRepository.findByWorkRepositoryLinkId(link.getId());
        if (prOpt.isPresent() && repo != null) {
            GitHubPullRequestEntity pr = prOpt.get();
            out.append("## The engineer's pull request\n")
                    .append("Repository: ").append(repo.getFullName()).append("\n")
                    .append("PR #").append(pr.getPrNumber()).append(": ").append(nz(pr.getTitle()))
                    .append(" (").append(nz(pr.getSourceBranch())).append(" -> ").append(nz(pr.getTargetBranch()))
                    .append(", ").append(nz(pr.getStatus())).append(")\n");
            if (!nz(pr.getDescription()).isBlank()) {
                out.append("Description:\n").append(pr.getDescription().strip()).append("\n");
            }
            out.append("\n").append(diff(userId, repo, pr)).append("\n");
        } else if (repo != null) {
            out.append("## The engineer's repository\n").append(repo.getFullName())
                    .append(". No pull request has been submitted yet.\n\n");
        }

        List<EngineeringReview> reviews = reviewRepository.findByWorkRepositoryLinkIdOrderByIterationNumberAsc(link.getId());
        if (!reviews.isEmpty()) {
            EngineeringReview latest = reviews.get(reviews.size() - 1);
            out.append("## Latest review (iteration ").append(latest.getIterationNumber()).append(" of ")
                    .append(reviews.size()).append(")\n")
                    .append("Decision: ").append(latest.getDecision()).append("\n");
            section(out, "Overall assessment", latest.getOverallAssessment());
            section(out, "Strengths", latest.getStrengths());
            section(out, "Concerns", latest.getConcerns());
            section(out, "Required changes", latest.getRequiredChanges());
            section(out, "Questions from the reviewer", latest.getQuestions());
            section(out, "Suggestions", latest.getSuggestions());
            List<EngineeringReviewFileComment> comments = fileCommentRepository.findByReviewIdOrderByCreatedAtAsc(latest.getId());
            if (!comments.isEmpty()) {
                out.append("File comments:\n");
                for (EngineeringReviewFileComment c : comments) {
                    out.append("- ").append(nz(c.getFilePath()));
                    if (!nz(c.getLineRange()).isBlank()) out.append(" (lines ").append(c.getLineRange()).append(")");
                    out.append(": ");
                    if (!nz(c.getConcern()).isBlank()) out.append(c.getConcern().strip()).append(" ");
                    if (!nz(c.getQuestion()).isBlank()) out.append("Question: ").append(c.getQuestion().strip()).append(" ");
                    if (!nz(c.getSuggestion()).isBlank()) out.append("Suggestion: ").append(c.getSuggestion().strip());
                    out.append("\n");
                }
            }
            out.append("\n");
        }
        return out.toString();
    }

    private String diff(UUID userId, GitHubRepositoryEntity repo, GitHubPullRequestEntity pr) {
        CachedDiff cached = diffCache.get(pr.getId());
        if (cached != null && cached.fetchedAt().plus(DIFF_CACHE_TTL).isAfter(Instant.now())) {
            return cached.text();
        }
        String text;
        try {
            String token = connectionRepository.findByUserId(userId)
                    .map(c -> tokenEncryptionService.decrypt(c.getAccessToken()))
                    .orElse(null);
            if (token == null) {
                // Not cached: the engineer may reconnect GitHub in the meantime.
                return "Diff: unavailable (the engineer's GitHub account is not connected).\n";
            }
            List<GitHubPRFile> files = CompletableFuture
                    .supplyAsync(() -> gitHubApiClient.fetchPullRequestFiles(token, repo.getOwner(), repo.getName(),
                            pr.getPrNumber(), MAX_FILES))
                    .get(GITHUB_TIMEOUT.toSeconds(), TimeUnit.SECONDS);
            text = formatDiff(files);
        } catch (Exception e) {
            log.warn("[Mentor] Could not fetch the diff of PR {} ({}): {}", pr.getId(), repo.getFullName(), e.getClass().getSimpleName());
            return "Diff: unavailable right now (GitHub could not be reached). Ask the engineer about the code if you need it.\n";
        }
        diffCache.put(pr.getId(), new CachedDiff(Instant.now(), text));
        return text;
    }

    /** Unified diff of the changed files, within a size budget; anything left out is named, never silently dropped. */
    static String formatDiff(List<GitHubPRFile> files) {
        if (files.isEmpty()) return "Diff: the pull request has no changed files.\n";
        StringBuilder out = new StringBuilder("Diff (files changed in the pull request):\n");
        int budget = MAX_DIFF_CHARS;
        StringBuilder omitted = new StringBuilder();
        for (GitHubPRFile f : files) {
            String header = "### " + f.filename() + " (" + f.status() + ", +" + f.additions() + " -" + f.deletions() + ")\n";
            String patch = f.patch();
            if (patch == null) {
                out.append(header).append("(no textual diff: binary or too large for GitHub to show)\n");
                continue;
            }
            boolean truncated = patch.length() > MAX_PATCH_CHARS_PER_FILE;
            if (truncated) patch = patch.substring(0, MAX_PATCH_CHARS_PER_FILE);
            if (header.length() + patch.length() > budget) {
                omitted.append(omitted.isEmpty() ? "" : ", ").append(f.filename());
                continue;
            }
            out.append(header).append("```diff\n").append(patch).append("\n```\n");
            if (truncated) out.append("(this file's diff is cut off after ").append(MAX_PATCH_CHARS_PER_FILE).append(" characters)\n");
            budget -= header.length() + patch.length();
        }
        if (!omitted.isEmpty()) {
            out.append("Not shown (size limit): ").append(omitted).append(". Ask the engineer about these files if they matter.\n");
        }
        if (files.size() >= MAX_FILES) {
            out.append("Only the first ").append(MAX_FILES).append(" changed files are listed.\n");
        }
        return out.toString();
    }

    private static void section(StringBuilder out, String label, String value) {
        if (value != null && !value.isBlank()) out.append(label).append(":\n").append(value.strip()).append("\n");
    }

    private static String nz(String s) {
        return s == null ? "" : s;
    }
}

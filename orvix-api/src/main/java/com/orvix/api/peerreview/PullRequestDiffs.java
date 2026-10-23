package com.orvix.api.peerreview;

import com.orvix.api.github.repository.GitHubConnectionRepository;
import com.orvix.api.github.security.TokenEncryptionService;
import com.orvix.api.github.service.GitHubApiClient;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

/**
 * The files a pull request changes, fetched from GitHub with the author's own token (their repository may
 * be private), so a peer can read the code inside Orvix. Cached briefly: several peers often open the same
 * pull request, and the page reloads while a review is being written.
 */
@Component
public class PullRequestDiffs {

    private static final Logger log = LoggerFactory.getLogger(PullRequestDiffs.class);

    static final int MAX_FILES = 50;
    static final int MAX_PATCH_CHARS_PER_FILE = 20_000;
    static final int MAX_DIFF_CHARS = 150_000;
    private static final Duration GITHUB_TIMEOUT = Duration.ofSeconds(8);
    private static final Duration CACHE_TTL = Duration.ofMinutes(2);

    public record DiffFile(String filename, String status, int additions, int deletions, String patch, boolean truncated) {}

    /** {@code note} explains anything missing; {@code files} is empty when the diff is unavailable. */
    public record Diff(boolean available, String note, List<DiffFile> files) {}

    private record Cached(Instant fetchedAt, Diff diff) {}

    private final GitHubApiClient gitHub;
    private final GitHubConnectionRepository connections;
    private final TokenEncryptionService encryption;
    private final Map<UUID, Cached> cache = new ConcurrentHashMap<>();

    public PullRequestDiffs(GitHubApiClient gitHub, GitHubConnectionRepository connections, TokenEncryptionService encryption) {
        this.gitHub = gitHub;
        this.connections = connections;
        this.encryption = encryption;
    }

    Diff fetch(UUID authorId, UUID pullRequestId, String owner, String repo, int prNumber) {
        Cached cached = cache.get(pullRequestId);
        if (cached != null && cached.fetchedAt().plus(CACHE_TTL).isAfter(Instant.now())) {
            return cached.diff();
        }
        String token = token(authorId);
        if (token == null) {
            return new Diff(false, "The author's GitHub account is disconnected, so the code can't be shown here right now.", List.of());
        }
        List<GitHubApiClient.GitHubPRFile> files;
        try {
            files = CompletableFuture.supplyAsync(() -> gitHub.fetchPullRequestFiles(token, owner, repo, prNumber, MAX_FILES))
                    .get(GITHUB_TIMEOUT.toSeconds(), TimeUnit.SECONDS);
        } catch (Exception e) {
            log.warn("[PeerReview] Could not fetch the diff of {}/{}#{}: {}", owner, repo, prNumber, e.getClass().getSimpleName());
            return new Diff(false, "GitHub couldn't be reached. Try again in a minute.", List.of());
        }
        Diff diff = shape(files);
        cache.put(pullRequestId, new Cached(Instant.now(), diff));
        return diff;
    }

    private String token(UUID userId) {
        try {
            return connections.findByUserId(userId).map(c -> encryption.decrypt(c.getAccessToken())).orElse(null);
        } catch (RuntimeException e) {
            return null; // undecryptable, e.g. after a key rotation: same as disconnected
        }
    }

    /** Applies the size budget; files left out are named in the note, never dropped silently. */
    static Diff shape(List<GitHubApiClient.GitHubPRFile> files) {
        List<DiffFile> out = new ArrayList<>();
        List<String> omitted = new ArrayList<>();
        int budget = MAX_DIFF_CHARS;
        for (GitHubApiClient.GitHubPRFile f : files) {
            String patch = f.patch();
            boolean truncated = patch != null && patch.length() > MAX_PATCH_CHARS_PER_FILE;
            if (truncated) patch = patch.substring(0, patch.lastIndexOf('\n', MAX_PATCH_CHARS_PER_FILE) + 1);
            int size = patch == null ? 0 : patch.length();
            if (size > budget) {
                omitted.add(f.filename());
                patch = null;
                truncated = false;
            } else {
                budget -= size;
            }
            out.add(new DiffFile(f.filename(), f.status(), f.additions(), f.deletions(), patch, truncated));
        }
        String note = null;
        if (!omitted.isEmpty()) {
            note = "Too large to show here: " + String.join(", ", omitted) + ". Open the pull request on GitHub for these.";
        } else if (files.size() >= MAX_FILES) {
            note = "Only the first " + MAX_FILES + " changed files are shown.";
        }
        return new Diff(true, note, out);
    }
}

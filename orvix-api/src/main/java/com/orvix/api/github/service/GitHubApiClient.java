package com.orvix.api.github.service;

import java.util.List;

public interface GitHubApiClient {

    String exchangeCodeForToken(String code);

    GitHubUserProfile fetchUserProfile(String accessToken);

    /**
     * The account's primary email, only if GitHub reports it as verified (GET /user/emails);
     * null otherwise. Used to decide whether a GitHub login may be matched to an Orvix account.
     */
    default String fetchVerifiedPrimaryEmail(String accessToken) {
        return null;
    }

    List<GitHubUserRepo> fetchUserRepositories(String accessToken);

    GitHubPRDetails fetchPullRequest(String accessToken, String owner, String repo, int pullNumber);

    /**
     * The files changed by a pull request with their unified-diff patches (GET /pulls/{n}/files, first
     * {@code maxFiles} files). GitHub omits the patch for binary and very large files.
     */
    default List<GitHubPRFile> fetchPullRequestFiles(String accessToken, String owner, String repo, int pullNumber, int maxFiles) {
        return List.of();
    }

    /** Creates a repository in the user's account with an initial commit on the default branch (POST /user/repos). */
    default CreatedRepository createRepository(String accessToken, String name, String description, boolean isPrivate) {
        throw new UnsupportedOperationException("createRepository");
    }

    /** Adds the files to the branch in a single commit (git data API: tree, commit, ref update). */
    default void commitFiles(String accessToken, String owner, String repo, String branch, java.util.Map<String, String> files, String message) {
        throw new UnsupportedOperationException("commitFiles");
    }

    /** The repository's most recent GitHub Actions runs, newest first (GET /actions/runs). */
    default List<WorkflowRun> listWorkflowRuns(String accessToken, String owner, String repo) {
        return List.of();
    }

    /** The steps of every job in a run, in order (GET /actions/runs/{id}/jobs). */
    default List<RunStep> listRunSteps(String accessToken, String owner, String repo, long runId) {
        return List.of();
    }

    /** GitHub refused because a repository with that name already exists in the account. */
    class RepositoryNameTakenException extends RuntimeException {
        public RepositoryNameTakenException(String name) {
            super("A repository called " + name + " already exists.");
        }
    }

    /** GitHub refused because the token lacks the workflow permission needed to add Actions files. */
    class WorkflowPermissionException extends RuntimeException {
        public WorkflowPermissionException() {
            super("GitHub needs the workflow permission to add the checks file.");
        }
    }

    record CreatedRepository(Long id, String name, String fullName, String owner, String defaultBranch, boolean isPrivate, String htmlUrl) {}

    record WorkflowRun(long id, String name, String headBranch, String headSha, String status, String conclusion,
                       String htmlUrl, String updatedAt) {}

    record RunStep(String name, String status, String conclusion, int number) {}

    record GitHubUserProfile(
        Long id,
        String login,
        String avatarUrl,
        String htmlUrl,
        String name,
        String email
    ) {}

    record GitHubUserRepo(
        Long id,
        String name,
        String fullName,
        String owner,
        String defaultBranch,
        boolean isPrivate,
        String htmlUrl,
        String updatedAt
    ) {}

    record GitHubPRFile(
        String filename,
        String status,
        int additions,
        int deletions,
        String patch
    ) {}

    record GitHubPRDetails(
        Long id,
        Integer number,
        String title,
        String body,
        String htmlUrl,
        String sourceBranch,
        String targetBranch,
        String authorLogin,
        String state,
        boolean merged
    ) {}
}

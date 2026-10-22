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

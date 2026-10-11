package com.orvix.api.github.repository;

import com.orvix.api.github.entity.GitHubPullRequestEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;
import java.util.List;

public interface GitHubPullRequestRepository extends JpaRepository<GitHubPullRequestEntity, UUID> {
    Optional<GitHubPullRequestEntity> findByGithubPrId(Long githubPrId);
    Optional<GitHubPullRequestEntity> findByWorkRepositoryLinkId(UUID workRepositoryLinkId);
    Optional<GitHubPullRequestEntity> findByWorkRepositoryLinkIdAndPrNumber(UUID workRepositoryLinkId, Integer prNumber);
    List<GitHubPullRequestEntity> findByAuthorUsername(String authorUsername);
}

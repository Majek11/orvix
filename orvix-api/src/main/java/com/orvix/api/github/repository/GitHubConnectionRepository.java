package com.orvix.api.github.repository;

import com.orvix.api.github.entity.GitHubConnection;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface GitHubConnectionRepository extends JpaRepository<GitHubConnection, UUID> {
    Optional<GitHubConnection> findByUserId(UUID userId);
    Optional<GitHubConnection> findByGithubUsername(String githubUsername);
    Optional<GitHubConnection> findByGithubUserId(Long githubUserId);
    void deleteByUserId(UUID userId);
}

package com.orvix.api.github.repository;

import com.orvix.api.github.entity.GitHubRepositoryEntity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface GitHubRepositoryRepository extends JpaRepository<GitHubRepositoryEntity, UUID> {
    List<GitHubRepositoryEntity> findByConnectionId(UUID connectionId);
    Optional<GitHubRepositoryEntity> findByConnectionIdAndFullName(UUID connectionId, String fullName);
    Optional<GitHubRepositoryEntity> findByFullName(String fullName);
}

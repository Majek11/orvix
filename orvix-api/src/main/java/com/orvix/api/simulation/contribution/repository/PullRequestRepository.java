package com.orvix.api.simulation.contribution.repository;

import com.orvix.api.simulation.contribution.entity.PullRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.Optional;

public interface PullRequestRepository extends JpaRepository<PullRequest, UUID> {
    Optional<PullRequest> findByContributionId(UUID contributionId);
}

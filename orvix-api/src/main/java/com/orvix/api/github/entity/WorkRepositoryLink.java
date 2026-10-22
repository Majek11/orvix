package com.orvix.api.github.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "work_repository_links")
public class WorkRepositoryLink {

    @Id
    private UUID id;

    @Column(name = "assignment_id", nullable = false, unique = true)
    private UUID assignmentId;

    @Column(name = "github_repository_id", nullable = false)
    private UUID githubRepositoryId;

    @Enumerated(EnumType.STRING)
    @Column(name = "work_state", nullable = false)
    private WorkState workState;

    @Column(name = "recommended_branch", nullable = false)
    private String recommendedBranch;

    /** The reviewer who claimed this work (UNDER_REVIEW); only they or an admin may submit the review. */
    @Column(name = "claimed_by")
    private UUID claimedBy;

    public UUID getClaimedBy() { return claimedBy; }
    public void setClaimedBy(UUID claimedBy) { this.claimedBy = claimedBy; }

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;

    public WorkRepositoryLink() {}

    public WorkRepositoryLink(UUID id, UUID assignmentId, UUID githubRepositoryId, WorkState workState, String recommendedBranch) {
        this.id = id;
        this.assignmentId = assignmentId;
        this.githubRepositoryId = githubRepositoryId;
        this.workState = workState;
        this.recommendedBranch = recommendedBranch;
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getAssignmentId() { return assignmentId; }
    public UUID getGithubRepositoryId() { return githubRepositoryId; }
    public WorkState getWorkState() { return workState; }
    public void setWorkState(WorkState workState) {
        this.workState = workState;
        this.updatedAt = OffsetDateTime.now();
    }
    public String getRecommendedBranch() { return recommendedBranch; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}

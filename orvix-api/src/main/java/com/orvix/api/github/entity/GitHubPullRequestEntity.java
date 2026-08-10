package com.orvix.api.github.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "github_pull_requests")
public class GitHubPullRequestEntity {

    @Id
    private UUID id;

    @Column(name = "work_repository_link_id", nullable = false)
    private UUID workRepositoryLinkId;

    @Column(name = "github_pr_id", nullable = false)
    private Long githubPrId;

    @Column(name = "pr_number", nullable = false)
    private Integer prNumber;

    @Column(name = "title", nullable = false)
    private String title;

    @Column(name = "description")
    private String description;

    @Column(name = "html_url", nullable = false)
    private String htmlUrl;

    @Column(name = "source_branch", nullable = false)
    private String sourceBranch;

    @Column(name = "target_branch", nullable = false)
    private String targetBranch;

    @Column(name = "author_username", nullable = false)
    private String authorUsername;

    @Column(name = "status", nullable = false)
    private String status; // OPEN, CLOSED, MERGED

    @Column(name = "github_created_at")
    private OffsetDateTime githubCreatedAt;

    @Column(name = "github_updated_at")
    private OffsetDateTime githubUpdatedAt;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;

    public GitHubPullRequestEntity() {}

    public GitHubPullRequestEntity(UUID id, UUID workRepositoryLinkId, Long githubPrId, Integer prNumber,
                                  String title, String description, String htmlUrl, String sourceBranch,
                                  String targetBranch, String authorUsername, String status,
                                  OffsetDateTime githubCreatedAt, OffsetDateTime githubUpdatedAt) {
        this.id = id;
        this.workRepositoryLinkId = workRepositoryLinkId;
        this.githubPrId = githubPrId;
        this.prNumber = prNumber;
        this.title = title;
        this.description = description;
        this.htmlUrl = htmlUrl;
        this.sourceBranch = sourceBranch;
        this.targetBranch = targetBranch;
        this.authorUsername = authorUsername;
        this.status = status;
        this.githubCreatedAt = githubCreatedAt;
        this.githubUpdatedAt = githubUpdatedAt;
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getWorkRepositoryLinkId() { return workRepositoryLinkId; }
    public Long getGithubPrId() { return githubPrId; }
    public Integer getPrNumber() { return prNumber; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getHtmlUrl() { return htmlUrl; }
    public String getSourceBranch() { return sourceBranch; }
    public String getTargetBranch() { return targetBranch; }
    public String getAuthorUsername() { return authorUsername; }
    public String getStatus() { return status; }
    public void setStatus(String status) {
        this.status = status;
        this.updatedAt = OffsetDateTime.now();
    }
    public OffsetDateTime getGithubCreatedAt() { return githubCreatedAt; }
    public OffsetDateTime getGithubUpdatedAt() { return githubUpdatedAt; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}

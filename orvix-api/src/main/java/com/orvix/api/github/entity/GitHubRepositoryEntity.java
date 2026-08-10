package com.orvix.api.github.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "github_repositories")
public class GitHubRepositoryEntity {

    @Id
    private UUID id;

    @Column(name = "connection_id", nullable = false)
    private UUID connectionId;

    @Column(name = "github_repo_id", nullable = false)
    private Long githubRepoId;

    @Column(name = "name", nullable = false)
    private String name;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Column(name = "owner", nullable = false)
    private String owner;

    @Column(name = "default_branch", nullable = false)
    private String defaultBranch;

    @Column(name = "is_private", nullable = false)
    private boolean isPrivate;

    @Column(name = "html_url", nullable = false)
    private String htmlUrl;

    @Column(name = "last_activity_at")
    private OffsetDateTime lastActivityAt;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    public GitHubRepositoryEntity() {}

    public GitHubRepositoryEntity(UUID id, UUID connectionId, Long githubRepoId, String name, String fullName,
                                  String owner, String defaultBranch, boolean isPrivate, String htmlUrl,
                                  OffsetDateTime lastActivityAt) {
        this.id = id;
        this.connectionId = connectionId;
        this.githubRepoId = githubRepoId;
        this.name = name;
        this.fullName = fullName;
        this.owner = owner;
        this.defaultBranch = defaultBranch;
        this.isPrivate = isPrivate;
        this.htmlUrl = htmlUrl;
        this.lastActivityAt = lastActivityAt;
    }

    public UUID getId() { return id; }
    public UUID getConnectionId() { return connectionId; }
    public Long getGithubRepoId() { return githubRepoId; }
    public String getName() { return name; }
    public String getFullName() { return fullName; }
    public String getOwner() { return owner; }
    public String getDefaultBranch() { return defaultBranch; }
    public boolean isPrivate() { return isPrivate; }
    public String getHtmlUrl() { return htmlUrl; }
    public OffsetDateTime getLastActivityAt() { return lastActivityAt; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}

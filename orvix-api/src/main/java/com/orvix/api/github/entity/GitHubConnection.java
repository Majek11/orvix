package com.orvix.api.github.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "github_connections")
public class GitHubConnection {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Column(name = "github_user_id", nullable = false)
    private Long githubUserId;

    @Column(name = "github_username", nullable = false)
    private String githubUsername;

    @Column(name = "avatar_url")
    private String avatarUrl;

    @Column(name = "profile_url")
    private String profileUrl;

    @Column(name = "access_token", nullable = false)
    private String accessToken;

    @Column(name = "scope")
    private String scope;

    @Column(name = "created_at", insertable = false, updatable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at")
    private OffsetDateTime updatedAt;

    public GitHubConnection() {}

    public GitHubConnection(UUID id, UUID userId, Long githubUserId, String githubUsername,
                            String avatarUrl, String profileUrl, String accessToken, String scope) {
        this.id = id;
        this.userId = userId;
        this.githubUserId = githubUserId;
        this.githubUsername = githubUsername;
        this.avatarUrl = avatarUrl;
        this.profileUrl = profileUrl;
        this.accessToken = accessToken;
        this.scope = scope;
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public Long getGithubUserId() { return githubUserId; }
    public String getGithubUsername() { return githubUsername; }
    public void setGithubUserId(Long githubUserId) { this.githubUserId = githubUserId; }
    public void setGithubUsername(String githubUsername) { this.githubUsername = githubUsername; }
    public String getAvatarUrl() { return avatarUrl; }
    public void setAvatarUrl(String avatarUrl) { this.avatarUrl = avatarUrl; }
    public String getProfileUrl() { return profileUrl; }
    public void setProfileUrl(String profileUrl) { this.profileUrl = profileUrl; }
    public String getAccessToken() { return accessToken; }
    public void setAccessToken(String accessToken) { this.accessToken = accessToken; }
    public String getScope() { return scope; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
}

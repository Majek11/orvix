package com.orvix.api.identity.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import jakarta.persistence.Enumerated;
import jakarta.persistence.EnumType;
import jakarta.persistence.Version;
import java.util.UUID;
import java.time.LocalDateTime;

@Entity
@Table(name = "users")
public class User {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "first_name")
    private String firstName;

    @Column(name = "last_name")
    private String lastName;

    @Column(name = "email_verified", nullable = false)
    private boolean emailVerified = false;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Version
    @Column(nullable = false)
    private Integer version;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    /**
     * Embedded in each access token; bumping it invalidates every access token issued before
     * (password reset, role change). Checked on every request by JwtAuthenticationFilter.
     */
    @Column(name = "token_version", nullable = false)
    private int tokenVersion = 0;

    /** Set while an administrator has suspended the account (V41); a suspended user has no sessions. */
    @Column(name = "suspended_at")
    private java.time.OffsetDateTime suspendedAt;

    @Column(name = "suspended_reason")
    private String suspendedReason;

    public User() {
    }

    public User(UUID id, String email, String passwordHash, Role role, LocalDateTime createdAt) {
        this.id = id;
        this.email = email;
        this.passwordHash = passwordHash;
        this.role = role;
        this.createdAt = createdAt;
    }

    public User(UUID id, String email, String passwordHash, String firstName, String lastName, boolean emailVerified, Role role, LocalDateTime createdAt) {
        this.id = id;
        this.email = email;
        this.passwordHash = passwordHash;
        this.firstName = firstName;
        this.lastName = lastName;
        this.emailVerified = emailVerified;
        this.role = role;
        this.createdAt = createdAt;
    }


    public boolean isSuspended() { return suspendedAt != null; }
    public java.time.OffsetDateTime getSuspendedAt() { return suspendedAt; }
    public String getSuspendedReason() { return suspendedReason; }

    /** Suspends the account and ends every session it has (access tokens stop working immediately). */
    public void suspend(String reason) {
        this.suspendedAt = java.time.OffsetDateTime.now();
        this.suspendedReason = reason;
        bumpTokenVersion();
    }

    public void reinstate() {
        this.suspendedAt = null;
        this.suspendedReason = null;
    }

    public int getTokenVersion() { return tokenVersion; }
    /** Invalidates all access tokens issued so far. */
    public void bumpTokenVersion() { this.tokenVersion++; }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPasswordHash() { return passwordHash; }
    public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }

    public String getFirstName() { return firstName; }
    public void setFirstName(String firstName) { this.firstName = firstName; }

    public String getLastName() { return lastName; }
    public void setLastName(String lastName) { this.lastName = lastName; }

    public boolean isEmailVerified() { return emailVerified; }
    public void setEmailVerified(boolean emailVerified) { this.emailVerified = emailVerified; }

    public Role getRole() { return role; }
    public void setRole(Role role) { this.role = role; }

    public Integer getVersion() { return version; }
    public void setVersion(Integer version) { this.version = version; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}


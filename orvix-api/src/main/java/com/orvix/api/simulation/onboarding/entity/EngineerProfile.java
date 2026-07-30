package com.orvix.api.simulation.onboarding.entity;

import jakarta.persistence.*;
import java.util.List;
import java.util.UUID;
import java.time.LocalDateTime;

@Entity
@Table(name = "engineer_profiles")
public class EngineerProfile {
    @Id
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "experience_level")
    private String experienceLevel;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "profile_technologies", joinColumns = @JoinColumn(name = "profile_id"))
    @Column(name = "technology")
    private List<String> technologies;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "profile_interests", joinColumns = @JoinColumn(name = "profile_id"))
    @Column(name = "interest")
    private List<String> interests;

    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(name = "profile_industries", joinColumns = @JoinColumn(name = "profile_id"))
    @Column(name = "industry")
    private List<String> industries;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    public EngineerProfile() {}

    public EngineerProfile(UUID id, UUID userId, String experienceLevel, List<String> technologies, List<String> interests, List<String> industries, LocalDateTime createdAt) {
        this.id = id;
        this.userId = userId;
        this.experienceLevel = experienceLevel;
        this.technologies = technologies;
        this.interests = interests;
        this.industries = industries;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getExperienceLevel() { return experienceLevel; }
    public List<String> getTechnologies() { return technologies; }
    public List<String> getInterests() { return interests; }
    public List<String> getIndustries() { return industries; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}

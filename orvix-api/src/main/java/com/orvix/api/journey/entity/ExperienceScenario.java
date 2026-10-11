package com.orvix.api.journey.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "experience_scenarios")
public class ExperienceScenario {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(nullable = false, unique = true)
    private String slug;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String type;

    @Column
    private String industry;

    @Column(nullable = false)
    private String complexity;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String context;

    @Column(name = "why_explanation", columnDefinition = "TEXT", nullable = false)
    private String whyExplanation;

    @Column(name = "company_id")
    private UUID companyId;

    @Column(name = "created_at")
    private OffsetDateTime createdAt;

    // Competency keys this scenario develops
    @ElementCollection(fetch = FetchType.EAGER)
    @CollectionTable(
        name = "experience_scenario_competencies",
        joinColumns = @JoinColumn(name = "scenario_id")
    )
    @Column(name = "competency_key")
    private List<String> competencyKeys = new ArrayList<>();

    // Prerequisite entries: competency_key → min_level
    @OneToMany(fetch = FetchType.EAGER, cascade = CascadeType.ALL, orphanRemoval = true)
    @JoinColumn(name = "scenario_id")
    private List<ExperienceScenarioPrerequisite> prerequisites = new ArrayList<>();

    public ExperienceScenario() {}

    public UUID getId() { return id; }
    public String getSlug() { return slug; }
    public String getTitle() { return title; }
    public String getType() { return type; }
    public String getIndustry() { return industry; }
    public String getComplexity() { return complexity; }
    public String getContext() { return context; }
    public String getWhyExplanation() { return whyExplanation; }
    public UUID getCompanyId() { return companyId; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public List<String> getCompetencyKeys() { return competencyKeys; }
    public List<ExperienceScenarioPrerequisite> getPrerequisites() { return prerequisites; }
}

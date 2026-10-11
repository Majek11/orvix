package com.orvix.api.journey.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "experience_scenario_prerequisites")
public class ExperienceScenarioPrerequisite {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "scenario_id", nullable = false)
    private UUID scenarioId;

    @Column(name = "competency_key", nullable = false)
    private String competencyKey;

    @Column(name = "min_level", nullable = false)
    private String minLevel;

    public ExperienceScenarioPrerequisite() {}

    public UUID getId() { return id; }
    public UUID getScenarioId() { return scenarioId; }
    public String getCompetencyKey() { return competencyKey; }
    public String getMinLevel() { return minLevel; }
}

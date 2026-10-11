package com.orvix.api.outcome.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "outcome_scenarios")
public class OutcomeScenario {
    @Id private UUID id;
    @Column(name = "decision_scenario_id", nullable = false) private UUID decisionScenarioId;
    @Column(nullable = false) private String title;
    @Column(name = "implementation_description", nullable = false, columnDefinition = "TEXT") private String implementationDescription;
    @Column(name = "expected_outcomes", nullable = false, columnDefinition = "TEXT") private String expectedOutcomes;
    @Column(name = "secondary_effects", columnDefinition = "TEXT") private String secondaryEffects;
    @Column(name = "overall_state", nullable = false) private String overallState;
    @Column(name = "created_at", nullable = false) private OffsetDateTime createdAt;

    public OutcomeScenario() {}

    public OutcomeScenario(UUID decisionScenarioId, String title, String implementationDescription,
                           String expectedOutcomes, String overallState, String secondaryEffects) {
        this.id = UUID.randomUUID();
        this.decisionScenarioId = decisionScenarioId;
        this.title = title;
        this.implementationDescription = implementationDescription;
        this.expectedOutcomes = expectedOutcomes;
        this.overallState = overallState;
        this.secondaryEffects = secondaryEffects;
        this.createdAt = OffsetDateTime.now();
    }
    public UUID getId() { return id; }
    public UUID getDecisionScenarioId() { return decisionScenarioId; }
    public String getTitle() { return title; }
    public String getImplementationDescription() { return implementationDescription; }
    public String getExpectedOutcomes() { return expectedOutcomes; }
    public String getSecondaryEffects() { return secondaryEffects; }
    public String getOverallState() { return overallState; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}

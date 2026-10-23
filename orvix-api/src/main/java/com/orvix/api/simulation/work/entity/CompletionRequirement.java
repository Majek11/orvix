package com.orvix.api.simulation.work.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "completion_requirements")
public class CompletionRequirement {
    @Id
    private UUID id;
    @Column(name = "work_assignment_id")
    private UUID workAssignmentId;
    @Column(name = "requirement_type")
    private String requirementType;
    private String description;

    public CompletionRequirement() {}

    public CompletionRequirement(UUID workAssignmentId, String requirementType, String description) {
        this.id = UUID.randomUUID();
        this.workAssignmentId = workAssignmentId;
        this.requirementType = requirementType;
        this.description = description;
    }

    public UUID getId() { return id; }
    public UUID getWorkAssignmentId() { return workAssignmentId; }
    public String getRequirementType() { return requirementType; }
    public String getDescription() { return description; }
}

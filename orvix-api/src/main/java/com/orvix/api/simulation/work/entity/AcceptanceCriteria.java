package com.orvix.api.simulation.work.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "acceptance_criteria")
public class AcceptanceCriteria {
    @Id
    private UUID id;
    @Column(name = "work_assignment_id")
    private UUID workAssignmentId;
    private String description;
    @Column(name = "enforcement_type")
    private String enforcementType;
    @Column(name = "sort_order")
    private Integer sortOrder;

    public AcceptanceCriteria() {}

    public AcceptanceCriteria(UUID workAssignmentId, String description, String enforcementType, int sortOrder) {
        this.id = UUID.randomUUID();
        this.workAssignmentId = workAssignmentId;
        this.description = description;
        this.enforcementType = enforcementType;
        this.sortOrder = sortOrder;
    }

    public UUID getId() { return id; }
    public UUID getWorkAssignmentId() { return workAssignmentId; }
    public String getDescription() { return description; }
    public String getEnforcementType() { return enforcementType; }
    public Integer getSortOrder() { return sortOrder; }
}

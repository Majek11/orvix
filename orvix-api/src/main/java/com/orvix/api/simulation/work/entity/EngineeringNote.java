package com.orvix.api.simulation.work.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "engineering_notes")
public class EngineeringNote {
    @Id
    private UUID id;
    @Column(name = "work_assignment_id")
    private UUID workAssignmentId;
    private String content;
    @Column(name = "author_role")
    private String authorRole;
    @Column(name = "sort_order")
    private Integer sortOrder;

    public EngineeringNote() {}

    public UUID getId() { return id; }
    public UUID getWorkAssignmentId() { return workAssignmentId; }
    public String getContent() { return content; }
    public String getAuthorRole() { return authorRole; }
    public Integer getSortOrder() { return sortOrder; }
}

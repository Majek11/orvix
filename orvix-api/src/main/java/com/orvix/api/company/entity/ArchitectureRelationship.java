package com.orvix.api.company.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "architecture_relationships")
public class ArchitectureRelationship {

    @Id
    private UUID id;

    @Column(name = "from_component_id", nullable = false)
    private UUID fromComponentId;

    @Column(name = "to_component_id", nullable = false)
    private UUID toComponentId;

    @Column(name = "relationship_type", nullable = false)
    private String relationshipType;

    private String label;

    public ArchitectureRelationship() {}

    public UUID getId() { return id; }
    public UUID getFromComponentId() { return fromComponentId; }
    public UUID getToComponentId() { return toComponentId; }
    public String getRelationshipType() { return relationshipType; }
    public String getLabel() { return label; }
}

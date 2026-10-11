package com.orvix.api.company.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "architecture_components")
public class ArchitectureComponent {

    @Id
    private UUID id;

    @Column(name = "product_id", nullable = false)
    private UUID productId;

    @Column(nullable = false)
    private String name;

    @Column(name = "component_type", nullable = false)
    private String componentType;

    @Column(columnDefinition = "TEXT")
    private String description;

    private String technology;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    public ArchitectureComponent() {}

    public UUID getId() { return id; }
    public UUID getProductId() { return productId; }
    public String getName() { return name; }
    public String getComponentType() { return componentType; }
    public String getDescription() { return description; }
    public String getTechnology() { return technology; }
    public int getSortOrder() { return sortOrder; }
}

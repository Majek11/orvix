package com.orvix.api.simulation.work.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;

@Entity
@Table(name = "work_categories")
public class WorkCategory {
    @Id
    private UUID id;
    private String name;
    private String displayName;
    private String description;

    public WorkCategory() {}

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getDisplayName() { return displayName; }
    public String getDescription() { return description; }
}

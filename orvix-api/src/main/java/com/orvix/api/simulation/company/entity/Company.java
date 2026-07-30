package com.orvix.api.simulation.company.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.UUID;
import java.time.LocalDateTime;

@Entity
@Table(name = "companies")
public class Company {
    @Id
    private UUID id;
    private String name;
    private String description;
    private String industry;
    private LocalDateTime createdAt;

    public Company() {}

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getIndustry() { return industry; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}

package com.orvix.api.simulation.company.entity;

import jakarta.persistence.*;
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
    private String mission;

    @Column(name = "engineering_culture")
    private String engineeringCulture;

    @Column(name = "technical_philosophy")
    private String technicalPhilosophy;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    public Company() {}

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getIndustry() { return industry; }
    public String getMission() { return mission; }
    public String getEngineeringCulture() { return engineeringCulture; }
    public String getTechnicalPhilosophy() { return technicalPhilosophy; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}

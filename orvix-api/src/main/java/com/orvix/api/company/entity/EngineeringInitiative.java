package com.orvix.api.company.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "engineering_initiatives")
public class EngineeringInitiative {

    @Id
    private UUID id;

    @Column(name = "company_id", nullable = false)
    private UUID companyId;

    @Column(name = "team_id")
    private UUID teamId;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private String status;

    public EngineeringInitiative() {}

    public UUID getId() { return id; }
    public UUID getCompanyId() { return companyId; }
    public UUID getTeamId() { return teamId; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getStatus() { return status; }
}

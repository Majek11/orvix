package com.orvix.api.simulation.team.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "teams")
public class Team {
    @Id
    private UUID id;

    @Column(name = "company_id")
    private UUID companyId;

    private String name;
    private String description;
    private String responsibilities;

    @Column(name = "current_initiative")
    private String currentInitiative;

    public Team() {}

    public UUID getId() { return id; }
    public UUID getCompanyId() { return companyId; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getResponsibilities() { return responsibilities; }
    public String getCurrentInitiative() { return currentInitiative; }

    public static Team create(UUID companyId) {
        Team t = new Team();
        t.id = UUID.randomUUID();
        t.companyId = companyId;
        return t;
    }

    public void edit(String name, String description, String responsibilities, String currentInitiative) {
        this.name = name;
        this.description = description;
        this.responsibilities = responsibilities;
        this.currentInitiative = currentInitiative;
    }
}

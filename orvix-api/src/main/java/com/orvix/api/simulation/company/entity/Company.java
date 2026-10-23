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
    private String tagline;
    @Column(name = "brand_color")
    private String brandColor;
    private String headquarters;
    @Column(name = "founded_year")
    private Integer foundedYear;
    @Column(name = "employee_count")
    private String employeeCount;
    private String stage;
    private String customers;
    @Column(name = "tech_stack")
    private String techStack;
    @Column(name = "company_values")
    private String companyValues;
    /** DRAFT, PUBLISHED or ARCHIVED (V45). Engineers and onboarding only see PUBLISHED companies. */
    private String publication = "PUBLISHED";
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public Company() {}

    public UUID getId() { return id; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getIndustry() { return industry; }
    public String getMission() { return mission; }
    public String getEngineeringCulture() { return engineeringCulture; }
    public String getTechnicalPhilosophy() { return technicalPhilosophy; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public String getTagline() { return tagline; }
    public String getBrandColor() { return brandColor; }
    public String getHeadquarters() { return headquarters; }
    public Integer getFoundedYear() { return foundedYear; }
    public String getEmployeeCount() { return employeeCount; }
    public String getStage() { return stage; }
    public String getCustomers() { return customers; }
    public String getTechStack() { return techStack; }
    public String getCompanyValues() { return companyValues; }
    public String getPublication() { return publication; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }

    /** A new company written in the admin content editor; it starts as a draft. */
    public static Company draft() {
        Company c = new Company();
        c.id = UUID.randomUUID();
        c.createdAt = LocalDateTime.now();
        c.publication = "DRAFT";
        return c;
    }

    public void edit(String name, String industry, String description, String mission, String engineeringCulture,
                     String technicalPhilosophy, String tagline, String brandColor, String headquarters, Integer foundedYear,
                     String employeeCount, String stage, String customers, String techStack, String companyValues) {
        this.name = name;
        this.industry = industry;
        this.description = description;
        this.mission = mission;
        this.engineeringCulture = engineeringCulture;
        this.technicalPhilosophy = technicalPhilosophy;
        this.tagline = tagline;
        this.brandColor = brandColor;
        this.headquarters = headquarters;
        this.foundedYear = foundedYear;
        this.employeeCount = employeeCount;
        this.stage = stage;
        this.customers = customers;
        this.techStack = techStack;
        this.companyValues = companyValues;
        this.updatedAt = LocalDateTime.now();
    }

    public void setPublication(String publication) {
        this.publication = publication;
        this.updatedAt = LocalDateTime.now();
    }
}

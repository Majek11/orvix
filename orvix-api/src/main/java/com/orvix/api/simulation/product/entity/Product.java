package com.orvix.api.simulation.product.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "products")
public class Product {
    @Id
    private UUID id;

    @Column(name = "company_id")
    private UUID companyId;

    private String name;
    private String description;

    @Column(name = "business_purpose")
    private String businessPurpose;

    @Column(name = "target_users")
    private String targetUsers;

    @Column(name = "technical_context")
    private String technicalContext;

    @Column(name = "architecture_overview")
    private String architectureOverview;

    public Product() {}

    public UUID getId() { return id; }
    public UUID getCompanyId() { return companyId; }
    public String getName() { return name; }
    public String getDescription() { return description; }
    public String getBusinessPurpose() { return businessPurpose; }
    public String getTargetUsers() { return targetUsers; }
    public String getTechnicalContext() { return technicalContext; }
    public String getArchitectureOverview() { return architectureOverview; }

    public static Product create(UUID companyId) {
        Product p = new Product();
        p.id = UUID.randomUUID();
        p.companyId = companyId;
        return p;
    }

    public void edit(String name, String description, String businessPurpose, String targetUsers,
                     String technicalContext, String architectureOverview) {
        this.name = name;
        this.description = description;
        this.businessPurpose = businessPurpose;
        this.targetUsers = targetUsers;
        this.technicalContext = technicalContext;
        this.architectureOverview = architectureOverview;
    }
}

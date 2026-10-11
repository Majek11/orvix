package com.orvix.api.company.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "engineering_constraints")
public class EngineeringConstraint {

    @Id
    private UUID id;

    @Column(name = "company_id", nullable = false)
    private UUID companyId;

    @Column(name = "product_id")
    private UUID productId;

    @Column(name = "constraint_text", nullable = false, columnDefinition = "TEXT")
    private String constraintText;

    @Column(nullable = false)
    private String severity;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    public EngineeringConstraint() {}

    public UUID getId() { return id; }
    public UUID getCompanyId() { return companyId; }
    public UUID getProductId() { return productId; }
    public String getConstraintText() { return constraintText; }
    public String getSeverity() { return severity; }
    public int getSortOrder() { return sortOrder; }
}

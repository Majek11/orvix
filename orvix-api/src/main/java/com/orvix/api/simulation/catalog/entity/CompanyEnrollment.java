package com.orvix.api.simulation.catalog.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.util.UUID;
import java.time.LocalDateTime;

@Entity
@Table(name = "company_enrollments")
public class CompanyEnrollment {
    @Id
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(name = "company_id")
    private UUID companyId;

    private String role;

    @Column(name = "enrolled_at")
    private LocalDateTime enrolledAt;

    public CompanyEnrollment() {}

    public CompanyEnrollment(UUID id, UUID userId, UUID companyId, String role, LocalDateTime enrolledAt) {
        this.id = id;
        this.userId = userId;
        this.companyId = companyId;
        this.role = role;
        this.enrolledAt = enrolledAt;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getCompanyId() { return companyId; }
    public String getRole() { return role; }
    public LocalDateTime getEnrolledAt() { return enrolledAt; }
}

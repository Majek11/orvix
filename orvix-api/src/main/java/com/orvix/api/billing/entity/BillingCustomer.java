package com.orvix.api.billing.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

/** The payment provider's customer for a user (V42). */
@Entity
@Table(name = "billing_customers")
public class BillingCustomer {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(nullable = false)
    private String provider;

    @Column(name = "customer_code", nullable = false, unique = true)
    private String customerCode;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    protected BillingCustomer() {}

    public BillingCustomer(UUID userId, String provider, String customerCode) {
        this.userId = userId;
        this.provider = provider;
        this.customerCode = customerCode;
        this.createdAt = OffsetDateTime.now();
    }

    public UUID getUserId() { return userId; }
    public String getProvider() { return provider; }
    public String getCustomerCode() { return customerCode; }
}

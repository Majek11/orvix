package com.orvix.api.billing.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

/** A charge, identified by the provider's transaction reference (V42). */
@Entity
@Table(name = "payments")
public class Payment {

    public enum Kind { SUBSCRIPTION, SESSION }

    public enum Status { PENDING, SUCCESS, FAILED, REFUNDED }

    @Id
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Kind kind;

    @Column(nullable = false)
    private String provider;

    @Column(nullable = false, unique = true)
    private String reference;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status;

    @Column(name = "amount_minor", nullable = false)
    private long amountMinor;

    @Column(nullable = false)
    private String currency;

    private String description;

    @Column(name = "booked_session_id")
    private UUID bookedSessionId;

    @Column(name = "paid_at")
    private OffsetDateTime paidAt;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    protected Payment() {}

    public Payment(UUID userId, Kind kind, String provider, String reference, Status status, long amountMinor,
                   String currency, String description) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.kind = kind;
        this.provider = provider;
        this.reference = reference;
        this.status = status;
        this.amountMinor = amountMinor;
        this.currency = currency;
        this.description = description;
        this.createdAt = OffsetDateTime.now();
    }

    public UUID getBookedSessionId() { return bookedSessionId; }
    public void setBookedSessionId(UUID bookedSessionId) { this.bookedSessionId = bookedSessionId; }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public Kind getKind() { return kind; }
    public String getReference() { return reference; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public long getAmountMinor() { return amountMinor; }
    public void setAmountMinor(long amountMinor) { this.amountMinor = amountMinor; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public String getDescription() { return description; }
    public OffsetDateTime getPaidAt() { return paidAt; }
    public void setPaidAt(OffsetDateTime paidAt) { this.paidAt = paidAt; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}

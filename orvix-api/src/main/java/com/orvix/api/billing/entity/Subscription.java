package com.orvix.api.billing.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * A user's Pro plan (V42). The user has Pro while {@code currentPeriodEnd} is in the future, whatever
 * the status: a cancelled or non-renewing subscription keeps what was paid for until then.
 */
@Entity
@Table(name = "subscriptions")
public class Subscription {

    public enum Provider { PAYSTACK, COMP }

    public enum Status { ACTIVE, NON_RENEWING, PAST_DUE, CANCELLED }

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    @Column(nullable = false)
    private String plan = "PRO";

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Provider provider;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Status status;

    private String currency;

    @Column(name = "amount_minor")
    private Long amountMinor;

    @Column(name = "subscription_code", unique = true)
    private String subscriptionCode;

    @Column(name = "email_token")
    private String emailToken;

    @Column(name = "current_period_end")
    private OffsetDateTime currentPeriodEnd;

    @Column(name = "granted_by")
    private UUID grantedBy;

    private String note;

    @Version
    private long version;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected Subscription() {}

    public Subscription(UUID userId, Provider provider, Status status) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.provider = provider;
        this.status = status;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = this.createdAt;
    }

    public boolean isPro(OffsetDateTime now) {
        return currentPeriodEnd != null && currentPeriodEnd.isAfter(now);
    }

    public void touch() { this.updatedAt = OffsetDateTime.now(); }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getPlan() { return plan; }
    public Provider getProvider() { return provider; }
    public void setProvider(Provider provider) { this.provider = provider; }
    public Status getStatus() { return status; }
    public void setStatus(Status status) { this.status = status; }
    public String getCurrency() { return currency; }
    public void setCurrency(String currency) { this.currency = currency; }
    public Long getAmountMinor() { return amountMinor; }
    public void setAmountMinor(Long amountMinor) { this.amountMinor = amountMinor; }
    public String getSubscriptionCode() { return subscriptionCode; }
    public void setSubscriptionCode(String subscriptionCode) { this.subscriptionCode = subscriptionCode; }
    public String getEmailToken() { return emailToken; }
    public void setEmailToken(String emailToken) { this.emailToken = emailToken; }
    public OffsetDateTime getCurrentPeriodEnd() { return currentPeriodEnd; }
    public void setCurrentPeriodEnd(OffsetDateTime currentPeriodEnd) { this.currentPeriodEnd = currentPeriodEnd; }
    public UUID getGrantedBy() { return grantedBy; }
    public void setGrantedBy(UUID grantedBy) { this.grantedBy = grantedBy; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }
}

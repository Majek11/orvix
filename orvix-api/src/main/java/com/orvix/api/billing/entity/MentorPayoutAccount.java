package com.orvix.api.billing.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

/** A mentor's payout subaccount (V43). The full account number is never stored. */
@Entity
@Table(name = "mentor_payout_accounts")
public class MentorPayoutAccount {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Column(nullable = false)
    private String provider;

    @Column(name = "subaccount_code", nullable = false, unique = true)
    private String subaccountCode;

    @Column(name = "bank_code", nullable = false)
    private String bankCode;

    @Column(name = "bank_name", nullable = false)
    private String bankName;

    @Column(name = "account_name", nullable = false)
    private String accountName;

    @Column(name = "account_last4", nullable = false)
    private String accountLast4;

    @Column(nullable = false)
    private String currency;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    protected MentorPayoutAccount() {}

    public MentorPayoutAccount(UUID userId) {
        this.userId = userId;
        this.provider = "PAYSTACK";
        this.createdAt = OffsetDateTime.now();
    }

    public void set(String subaccountCode, String bankCode, String bankName, String accountName, String accountLast4,
                    String currency) {
        this.subaccountCode = subaccountCode;
        this.bankCode = bankCode;
        this.bankName = bankName;
        this.accountName = accountName;
        this.accountLast4 = accountLast4;
        this.currency = currency;
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getUserId() { return userId; }
    public String getSubaccountCode() { return subaccountCode; }
    public String getBankName() { return bankName; }
    public String getAccountName() { return accountName; }
    public String getAccountLast4() { return accountLast4; }
    public String getCurrency() { return currency; }
}

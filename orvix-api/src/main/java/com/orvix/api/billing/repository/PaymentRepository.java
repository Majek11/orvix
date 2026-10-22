package com.orvix.api.billing.repository;

import com.orvix.api.billing.entity.Payment;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PaymentRepository extends JpaRepository<Payment, UUID> {
    Optional<Payment> findByReference(String reference);
    List<Payment> findTop20ByUserIdOrderByCreatedAtDesc(UUID userId);
    Page<Payment> findAllByOrderByCreatedAtDesc(Pageable pageable);

    /**
     * Marks a payment successful exactly once; returns 1 only for the caller that made the change, so
     * a webhook and a browser verification racing on the same charge cannot both extend the plan.
     */
    @org.springframework.data.jpa.repository.Modifying
    @org.springframework.data.jpa.repository.Query("UPDATE Payment p SET p.status = com.orvix.api.billing.entity.Payment.Status.SUCCESS, "
            + "p.paidAt = :paidAt, p.amountMinor = :amount, p.currency = :currency "
            + "WHERE p.reference = :reference AND p.status <> com.orvix.api.billing.entity.Payment.Status.SUCCESS")
    int markSucceeded(@org.springframework.data.repository.query.Param("reference") String reference,
                      @org.springframework.data.repository.query.Param("paidAt") java.time.OffsetDateTime paidAt,
                      @org.springframework.data.repository.query.Param("amount") long amount,
                      @org.springframework.data.repository.query.Param("currency") String currency);
}

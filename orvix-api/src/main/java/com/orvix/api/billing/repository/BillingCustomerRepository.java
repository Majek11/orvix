package com.orvix.api.billing.repository;

import com.orvix.api.billing.entity.BillingCustomer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface BillingCustomerRepository extends JpaRepository<BillingCustomer, UUID> {
    Optional<BillingCustomer> findByCustomerCode(String customerCode);
}

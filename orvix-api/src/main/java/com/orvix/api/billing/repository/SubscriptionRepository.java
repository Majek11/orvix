package com.orvix.api.billing.repository;

import com.orvix.api.billing.entity.Subscription;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;
import java.util.UUID;

public interface SubscriptionRepository extends JpaRepository<Subscription, UUID>, JpaSpecificationExecutor<Subscription> {
    Optional<Subscription> findByUserId(UUID userId);
    Optional<Subscription> findBySubscriptionCode(String subscriptionCode);
}

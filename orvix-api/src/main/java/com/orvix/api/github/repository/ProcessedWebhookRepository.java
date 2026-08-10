package com.orvix.api.github.repository;

import com.orvix.api.github.entity.ProcessedWebhook;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface ProcessedWebhookRepository extends JpaRepository<ProcessedWebhook, UUID> {
    Optional<ProcessedWebhook> findByDeliveryId(String deliveryId);
    boolean existsByDeliveryId(String deliveryId);
}

package com.orvix.api.experience.repository;

import com.orvix.api.experience.entity.ProductAnalyticsEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.List;

public interface ProductAnalyticsEventRepository extends JpaRepository<ProductAnalyticsEvent, UUID> {
    List<ProductAnalyticsEvent> findByUserId(UUID userId);
}

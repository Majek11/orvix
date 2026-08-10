package com.orvix.api.experience.service;

import com.orvix.api.experience.entity.ProductAnalyticsEvent;
import com.orvix.api.experience.repository.ProductAnalyticsEventRepository;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.UUID;

@Service
public class ProductAnalyticsService {
    private static final Logger log = LoggerFactory.getLogger(ProductAnalyticsService.class);
    
    private final ProductAnalyticsEventRepository analyticsRepository;
    private final UserRepository userRepository;

    public ProductAnalyticsService(ProductAnalyticsEventRepository analyticsRepository, UserRepository userRepository) {
        this.analyticsRepository = analyticsRepository;
        this.userRepository = userRepository;
    }

    @Transactional
    public void trackEvent(UUID userId, String eventType, String metadata) {
        try {
            User user = userRepository.findById(userId).orElseThrow();
            ProductAnalyticsEvent event = new ProductAnalyticsEvent();
            event.setUser(user);
            event.setEventType(eventType);
            event.setMetadata(metadata);
            analyticsRepository.save(event);
            log.info("Tracked analytics event: {} for user: {}", eventType, userId);
        } catch (Exception e) {
            log.warn("Failed to track analytics event {} for user {}", eventType, userId, e);
        }
    }
}

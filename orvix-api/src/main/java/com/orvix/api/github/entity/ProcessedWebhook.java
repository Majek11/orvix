package com.orvix.api.github.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "processed_webhooks")
public class ProcessedWebhook {

    @Id
    private UUID id;

    @Column(name = "delivery_id", nullable = false, unique = true)
    private String deliveryId;

    @Column(name = "event_type", nullable = false)
    private String eventType;

    @Column(name = "processed_at", insertable = false, updatable = false)
    private OffsetDateTime processedAt;

    public ProcessedWebhook() {}

    public ProcessedWebhook(UUID id, String deliveryId, String eventType) {
        this.id = id;
        this.deliveryId = deliveryId;
        this.eventType = eventType;
    }

    public UUID getId() { return id; }
    public String getDeliveryId() { return deliveryId; }
    public String getEventType() { return eventType; }
    public OffsetDateTime getProcessedAt() { return processedAt; }
}

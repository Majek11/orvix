package com.orvix.api.company.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "company_history_events")
public class CompanyHistoryEvent {

    @Id
    private UUID id;

    @Column(name = "company_id", nullable = false)
    private UUID companyId;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "event_date")
    private String eventDate;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder;

    public CompanyHistoryEvent() {}

    public UUID getId() { return id; }
    public UUID getCompanyId() { return companyId; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getEventDate() { return eventDate; }
    public int getSortOrder() { return sortOrder; }
}

package com.orvix.api.decision.entity;

import jakarta.persistence.*;
import java.util.UUID;

@Entity
@Table(name = "decision_alternatives")
public class DecisionAlternative {

    @Id
    private UUID id;

    @Column(name = "decision_id", nullable = false)
    private UUID decisionId;

    @Column(nullable = false)
    private String name;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    @Column(columnDefinition = "TEXT")
    private String pros;

    @Column(columnDefinition = "TEXT")
    private String cons;

    @Column(name = "reason_rejected", columnDefinition = "TEXT")
    private String reasonRejected;

    @Column(name = "sort_order")
    private int sortOrder;

    public DecisionAlternative() {}

    public DecisionAlternative(UUID decisionId, String name, String description,
                                String pros, String cons, String reasonRejected, int sortOrder) {
        this.id = UUID.randomUUID();
        this.decisionId = decisionId;
        this.name = name;
        this.description = description;
        this.pros = pros;
        this.cons = cons;
        this.reasonRejected = reasonRejected;
        this.sortOrder = sortOrder;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public UUID getDecisionId() { return decisionId; }
    public void setDecisionId(UUID decisionId) { this.decisionId = decisionId; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public String getPros() { return pros; }
    public void setPros(String pros) { this.pros = pros; }
    public String getCons() { return cons; }
    public void setCons(String cons) { this.cons = cons; }
    public String getReasonRejected() { return reasonRejected; }
    public void setReasonRejected(String reasonRejected) { this.reasonRejected = reasonRejected; }
    public int getSortOrder() { return sortOrder; }
    public void setSortOrder(int sortOrder) { this.sortOrder = sortOrder; }
}

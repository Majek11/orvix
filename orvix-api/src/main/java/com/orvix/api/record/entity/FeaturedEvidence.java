package com.orvix.api.record.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "featured_evidence")
public class FeaturedEvidence {
    @Id private UUID id;
    @Column(name = "user_id", nullable = false) private UUID userId;
    @Column(name = "evidence_id", nullable = false) private UUID evidenceId;
    @Column(columnDefinition = "TEXT") private String note;
    @Column(name = "featured_at", nullable = false) private OffsetDateTime featuredAt;

    public FeaturedEvidence() {}
    public FeaturedEvidence(UUID userId, UUID evidenceId, String note) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.evidenceId = evidenceId;
        this.note = note;
        this.featuredAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getEvidenceId() { return evidenceId; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public OffsetDateTime getFeaturedAt() { return featuredAt; }
}

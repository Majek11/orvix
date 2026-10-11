package com.orvix.api.mentorship.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * Server-authoritative per-participant governance state for an Orvix Meet session.
 * Written by host-control endpoints and read at meeting-token issuance so that a
 * removed/muted/camera-disabled participant cannot bypass the restriction by
 * requesting a fresh token or reconnecting.
 */
@Entity
@Table(name = "meet_participant_states",
        uniqueConstraints = @UniqueConstraint(name = "uq_meet_participant_state",
                columnNames = {"session_id", "user_id"}))
public class MeetParticipantState {

    @Id
    private UUID id;

    @Column(name = "session_id", nullable = false)
    private UUID sessionId;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(nullable = false)
    private boolean admitted = false;

    @Column(nullable = false)
    private boolean removed = false;

    @Column(nullable = false)
    private boolean muted = false;

    @Column(name = "camera_disabled", nullable = false)
    private boolean cameraDisabled = false;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    protected MeetParticipantState() {}

    public MeetParticipantState(UUID sessionId, UUID userId) {
        this.id = UUID.randomUUID();
        this.sessionId = sessionId;
        this.userId = userId;
    }

    public UUID getId() { return id; }
    public UUID getSessionId() { return sessionId; }
    public UUID getUserId() { return userId; }
    public boolean isAdmitted() { return admitted; }
    public boolean isRemoved() { return removed; }
    public boolean isMuted() { return muted; }
    public boolean isCameraDisabled() { return cameraDisabled; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    public void setAdmitted(boolean admitted) { this.admitted = admitted; touch(); }
    public void setRemoved(boolean removed) { this.removed = removed; touch(); }
    public void setMuted(boolean muted) { this.muted = muted; touch(); }
    public void setCameraDisabled(boolean cameraDisabled) { this.cameraDisabled = cameraDisabled; touch(); }

    private void touch() { this.updatedAt = OffsetDateTime.now(); }
}

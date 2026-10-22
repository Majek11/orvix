package com.orvix.api.mentorship.dto;

import java.time.OffsetDateTime;
import java.util.List;

/**
 * Server-authoritative meeting state. The host sees every participant; an engineer sees only
 * their own entry (enough to show host-applied restrictions after a reconnect).
 */
public record MeetStateResponse(
        String sessionStatus,
        boolean meetLocked,
        List<Participant> participants
) {
    /**
     * @param waiting asked to join the locked meeting recently and not yet admitted
     * @param connected connected to the media room right now (from the provider, or from its webhooks)
     */
    public record Participant(
            String identity,
            String name,
            String role,
            boolean admitted,
            boolean removed,
            boolean muted,
            boolean cameraDisabled,
            boolean waiting,
            OffsetDateTime waitingSince,
            boolean connected
    ) {}
}

package com.orvix.api.mentorship.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;
import java.util.Set;

/**
 * Used when no media provider is configured ({@code orvix.meet.provider=none}, the default).
 *
 * <p>It never pretends a meeting exists: token issuance fails with a clear "live meetings are
 * unavailable" error, and {@link #isProviderEnabled()} is false so the API can say so up front.
 * Host actions still persist their state in the database (so a removal or lock holds once a provider
 * is configured); the provider-side calls are only logged.
 */
@Service
@ConditionalOnProperty(name = "orvix.meet.provider", havingValue = "none", matchIfMissing = true)
public class NoopLiveKitRoomService implements LiveKitRoomService {

    private static final Logger log = LoggerFactory.getLogger(NoopLiveKitRoomService.class);

    static final String UNAVAILABLE = "Live meetings are unavailable: no media provider is configured on this server.";

    @Override
    public boolean isProviderEnabled() {
        return false;
    }

    @Override
    public String providerName() {
        return "none";
    }

    @Override
    public String clientUrl() {
        return null;
    }

    @Override
    public String createParticipantToken(String roomName, String identity, String displayName, String metadata,
                                         List<String> publishSources, Duration ttl) {
        throw new MeetProviderException(UNAVAILABLE);
    }

    @Override
    public void ensureRoom(String roomName) {
        // Nothing to create without a provider.
    }

    @Override
    public Set<String> listParticipantIdentities(String roomName) {
        return Set.of();
    }

    @Override
    public void updatePublishPermissions(String roomName, String identity, List<String> allowedSources) {
        log.info("[Meet] (no provider) publish permissions room={} participant={} sources={}", roomName, identity, allowedSources);
    }

    @Override
    public void removeParticipant(String roomName, String identity) {
        log.info("[Meet] (no provider) remove requested room={} participant={}", roomName, identity);
    }

    @Override
    public void setRoomLocked(String roomName, boolean locked) {
        log.info("[Meet] (no provider) lock={} requested room={}", locked, roomName);
    }

    @Override
    public void endRoom(String roomName) {
        log.info("[Meet] (no provider) end requested room={}", roomName);
    }

    @Override
    public MeetWebhookEvent verifyWebhook(String body, String authorizationHeader) {
        throw new MeetProviderException(UNAVAILABLE);
    }
}

package com.orvix.api.mentorship.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Default {@link LiveKitRoomService} used when no real LiveKit server is configured.
 * It records the intent (for audit/log correlation) but performs no provider call — the
 * authoritative enforcement in this configuration is the DB state + token gate in
 * {@link OrvixMeetService}. Replace/override with a real LiveKit-server-SDK bean when a
 * provider deployment and credentials are available.
 */
@Service
public class NoopLiveKitRoomService implements LiveKitRoomService {

    private static final Logger log = LoggerFactory.getLogger(NoopLiveKitRoomService.class);

    @Override
    public boolean isProviderEnabled() {
        return false;
    }

    @Override
    public void muteParticipant(String roomName, String participantIdentity) {
        log.info("[Meet] (no provider) mute requested room={} participant={}", roomName, participantIdentity);
    }

    @Override
    public void disableCamera(String roomName, String participantIdentity) {
        log.info("[Meet] (no provider) camera-disable requested room={} participant={}", roomName, participantIdentity);
    }

    @Override
    public void removeParticipant(String roomName, String participantIdentity) {
        log.info("[Meet] (no provider) remove requested room={} participant={}", roomName, participantIdentity);
    }

    @Override
    public void setRoomLocked(String roomName, boolean locked) {
        log.info("[Meet] (no provider) lock={} requested room={}", locked, roomName);
    }

    @Override
    public void endRoom(String roomName) {
        log.info("[Meet] (no provider) end requested room={}", roomName);
    }
}

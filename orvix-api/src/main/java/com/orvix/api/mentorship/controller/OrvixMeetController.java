package com.orvix.api.mentorship.controller;

import com.orvix.api.mentorship.dto.MeetContextResponse;
import com.orvix.api.mentorship.dto.MeetHostActionResponse;
import com.orvix.api.mentorship.dto.MeetJoinInfoResponse;
import com.orvix.api.mentorship.dto.MeetStateResponse;
import com.orvix.api.mentorship.dto.MeetTokenResponse;
import com.orvix.api.mentorship.service.OrvixMeetService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/sessions")
public class OrvixMeetController {

    private final OrvixMeetService meetService;

    public OrvixMeetController(OrvixMeetService meetService) {
        this.meetService = meetService;
    }

    private UUID getUserId() {
        return UUID.fromString((String) SecurityContextHolder.getContext().getAuthentication().getPrincipal());
    }

    @GetMapping("/{sessionId}/context")
    public ResponseEntity<MeetContextResponse> getMeetContext(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(meetService.getSessionContext(getUserId(), sessionId));
    }

    @GetMapping("/{sessionId}/submission")
    public ResponseEntity<MeetContextResponse.SubmissionContextDTO> getMeetSubmission(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(meetService.getSessionSubmission(getUserId(), sessionId));
    }

    /** Lobby information; issues no token, safe to poll. */
    @GetMapping("/{sessionId}/meet")
    public ResponseEntity<MeetJoinInfoResponse> getJoinInfo(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(meetService.getJoinInfo(getUserId(), sessionId));
    }

    /** Server-authoritative participant state (host: everyone; engineer: themselves). */
    @GetMapping("/{sessionId}/meet/state")
    public ResponseEntity<MeetStateResponse> getState(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(meetService.getState(getUserId(), sessionId));
    }

    @PostMapping("/{sessionId}/meet/token")
    public ResponseEntity<MeetTokenResponse> getMeetToken(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(meetService.generateMeetToken(getUserId(), sessionId));
    }

    @PostMapping("/{sessionId}/meet/admit/{participantId}")
    public MeetHostActionResponse admitParticipant(@PathVariable UUID sessionId, @PathVariable String participantId) {
        return meetService.admitParticipant(getUserId(), sessionId, participantId);
    }

    @PostMapping("/{sessionId}/meet/reject/{participantId}")
    public MeetHostActionResponse rejectParticipant(@PathVariable UUID sessionId, @PathVariable String participantId) {
        return meetService.rejectParticipant(getUserId(), sessionId, participantId);
    }

    @PostMapping("/{sessionId}/meet/mute/{participantId}")
    public MeetHostActionResponse muteParticipant(@PathVariable UUID sessionId, @PathVariable String participantId) {
        return meetService.muteParticipant(getUserId(), sessionId, participantId);
    }

    @PostMapping("/{sessionId}/meet/allow-microphone/{participantId}")
    public MeetHostActionResponse allowMicrophone(@PathVariable UUID sessionId, @PathVariable String participantId) {
        return meetService.allowMicrophone(getUserId(), sessionId, participantId);
    }

    @PostMapping("/{sessionId}/meet/camera/{participantId}")
    public MeetHostActionResponse disableCamera(@PathVariable UUID sessionId, @PathVariable String participantId) {
        return meetService.disableCamera(getUserId(), sessionId, participantId);
    }

    @PostMapping("/{sessionId}/meet/allow-camera/{participantId}")
    public MeetHostActionResponse allowCamera(@PathVariable UUID sessionId, @PathVariable String participantId) {
        return meetService.allowCamera(getUserId(), sessionId, participantId);
    }

    @PostMapping("/{sessionId}/meet/remove/{participantId}")
    public MeetHostActionResponse removeParticipant(@PathVariable UUID sessionId, @PathVariable String participantId) {
        return meetService.removeParticipant(getUserId(), sessionId, participantId);
    }

    @PostMapping("/{sessionId}/meet/lock")
    public MeetHostActionResponse lockMeeting(@PathVariable UUID sessionId) {
        return meetService.lockMeeting(getUserId(), sessionId);
    }

    @PostMapping("/{sessionId}/meet/unlock")
    public MeetHostActionResponse unlockMeeting(@PathVariable UUID sessionId) {
        return meetService.unlockMeeting(getUserId(), sessionId);
    }

    @PostMapping("/{sessionId}/meet/end")
    public MeetHostActionResponse endMeeting(@PathVariable UUID sessionId) {
        return meetService.endMeeting(getUserId(), sessionId);
    }
}

package com.orvix.api.mentorship.controller;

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
    public ResponseEntity<com.orvix.api.mentorship.dto.MeetContextResponse> getMeetContext(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(meetService.getSessionContext(getUserId(), sessionId));
    }

    @GetMapping("/{sessionId}/submission")
    public ResponseEntity<com.orvix.api.mentorship.dto.MeetContextResponse.SubmissionContextDTO> getMeetSubmission(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(meetService.getSessionSubmission(getUserId(), sessionId));
    }

    @PostMapping("/{sessionId}/meet/token")
    public ResponseEntity<MeetTokenResponse> getMeetToken(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(meetService.generateMeetToken(getUserId(), sessionId));
    }

    @PostMapping("/{sessionId}/meet/admit/{participantId}")
    public ResponseEntity<Void> admitParticipant(@PathVariable UUID sessionId, @PathVariable String participantId) {
        meetService.admitParticipant(getUserId(), sessionId, participantId);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{sessionId}/meet/reject/{participantId}")
    public ResponseEntity<Void> rejectParticipant(@PathVariable UUID sessionId, @PathVariable String participantId) {
        meetService.rejectParticipant(getUserId(), sessionId, participantId);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{sessionId}/meet/mute/{participantId}")
    public ResponseEntity<Void> muteParticipant(@PathVariable UUID sessionId, @PathVariable String participantId) {
        meetService.muteParticipant(getUserId(), sessionId, participantId);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{sessionId}/meet/camera/{participantId}")
    public ResponseEntity<Void> disableCamera(@PathVariable UUID sessionId, @PathVariable String participantId) {
        meetService.disableCamera(getUserId(), sessionId, participantId);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{sessionId}/meet/remove/{participantId}")
    public ResponseEntity<Void> removeParticipant(@PathVariable UUID sessionId, @PathVariable String participantId) {
        meetService.removeParticipant(getUserId(), sessionId, participantId);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{sessionId}/meet/lock")
    public ResponseEntity<Void> lockMeeting(@PathVariable UUID sessionId) {
        meetService.lockMeeting(getUserId(), sessionId);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{sessionId}/meet/unlock")
    public ResponseEntity<Void> unlockMeeting(@PathVariable UUID sessionId) {
        meetService.unlockMeeting(getUserId(), sessionId);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/{sessionId}/meet/end")
    public ResponseEntity<Void> endMeeting(@PathVariable UUID sessionId) {
        meetService.endMeeting(getUserId(), sessionId);
        return ResponseEntity.noContent().build();
    }
}

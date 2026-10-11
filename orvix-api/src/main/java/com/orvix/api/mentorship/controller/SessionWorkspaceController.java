package com.orvix.api.mentorship.controller;

import com.orvix.api.mentorship.dto.*;
import com.orvix.api.mentorship.service.SessionWorkspaceService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/sessions/{sessionId}/workspace")
public class SessionWorkspaceController {

    private final SessionWorkspaceService workspaceService;

    public SessionWorkspaceController(SessionWorkspaceService workspaceService) {
        this.workspaceService = workspaceService;
    }

    private UUID getUserId() {
        return UUID.fromString((String) SecurityContextHolder.getContext().getAuthentication().getPrincipal());
    }

    @GetMapping
    public ResponseEntity<SessionWorkspaceResponse> getWorkspace(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(workspaceService.getWorkspace(getUserId(), sessionId));
    }

    @PatchMapping("/notes")
    public ResponseEntity<SessionWorkspaceResponse> updateNotes(
            @PathVariable UUID sessionId,
            @RequestBody UpdateNotesRequest request
    ) {
        return ResponseEntity.ok(workspaceService.updateNotes(getUserId(), sessionId, request.sharedNotes()));
    }

    @PatchMapping("/next-steps")
    public ResponseEntity<SessionWorkspaceResponse> updateNextSteps(
            @PathVariable UUID sessionId,
            @RequestBody UpdateNextStepsRequest request
    ) {
        return ResponseEntity.ok(workspaceService.updateNextSteps(getUserId(), sessionId, request.nextSteps()));
    }

    @PostMapping("/discussions")
    public ResponseEntity<SessionWorkspaceResponse> addDiscussionPoint(
            @PathVariable UUID sessionId,
            @RequestBody DiscussionPointRequest request
    ) {
        return ResponseEntity.ok(workspaceService.addDiscussionPoint(getUserId(), sessionId, request.content()));
    }

    @PatchMapping("/discussions/{id}")
    public ResponseEntity<SessionWorkspaceResponse> updateDiscussionPoint(
            @PathVariable UUID sessionId,
            @PathVariable UUID id,
            @RequestBody DiscussionPointRequest request
    ) {
        return ResponseEntity.ok(workspaceService.updateDiscussionPoint(getUserId(), sessionId, id, request.content()));
    }

    @DeleteMapping("/discussions/{id}")
    public ResponseEntity<SessionWorkspaceResponse> deleteDiscussionPoint(
            @PathVariable UUID sessionId,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(workspaceService.deleteDiscussionPoint(getUserId(), sessionId, id));
    }

    @PostMapping("/decisions")
    public ResponseEntity<SessionWorkspaceResponse> addTechnicalDecision(
            @PathVariable UUID sessionId,
            @RequestBody TechnicalDecisionRequest request
    ) {
        return ResponseEntity.ok(workspaceService.addTechnicalDecision(getUserId(), sessionId, request.title(), request.description()));
    }

    @PatchMapping("/decisions/{id}")
    public ResponseEntity<SessionWorkspaceResponse> updateTechnicalDecision(
            @PathVariable UUID sessionId,
            @PathVariable UUID id,
            @RequestBody TechnicalDecisionRequest request
    ) {
        return ResponseEntity.ok(workspaceService.updateTechnicalDecision(getUserId(), sessionId, id, request.title(), request.description()));
    }

    @DeleteMapping("/decisions/{id}")
    public ResponseEntity<SessionWorkspaceResponse> deleteTechnicalDecision(
            @PathVariable UUID sessionId,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(workspaceService.deleteTechnicalDecision(getUserId(), sessionId, id));
    }

    @PostMapping("/actions")
    public ResponseEntity<SessionWorkspaceResponse> addActionItem(
            @PathVariable UUID sessionId,
            @RequestBody ActionItemRequest request
    ) {
        return ResponseEntity.ok(workspaceService.addActionItem(
                getUserId(), sessionId, request.title(), request.description(), request.assigneeId()
        ));
    }

    @PatchMapping("/actions/{id}")
    public ResponseEntity<SessionWorkspaceResponse> updateActionItem(
            @PathVariable UUID sessionId,
            @PathVariable UUID id,
            @RequestBody ActionItemRequest request
    ) {
        return ResponseEntity.ok(workspaceService.updateActionItem(
                getUserId(), sessionId, id, request.title(), request.description(), request.assigneeId(), request.status()
        ));
    }

    @DeleteMapping("/actions/{id}")
    public ResponseEntity<SessionWorkspaceResponse> deleteActionItem(
            @PathVariable UUID sessionId,
            @PathVariable UUID id
    ) {
        return ResponseEntity.ok(workspaceService.deleteActionItem(getUserId(), sessionId, id));
    }

    @GetMapping("/private-notes")
    public ResponseEntity<PrivateNoteResponse> getPrivateNotes(@PathVariable UUID sessionId) {
        return ResponseEntity.ok(workspaceService.getPrivateNotes(getUserId(), sessionId));
    }

    @PatchMapping("/private-notes")
    public ResponseEntity<PrivateNoteResponse> updatePrivateNotes(
            @PathVariable UUID sessionId,
            @RequestBody PrivateNoteRequest request
    ) {
        return ResponseEntity.ok(workspaceService.updatePrivateNotes(getUserId(), sessionId, request.notes()));
    }
}

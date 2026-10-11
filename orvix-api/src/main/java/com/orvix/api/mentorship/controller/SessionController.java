package com.orvix.api.mentorship.controller;

import com.orvix.api.mentorship.dto.BookedSessionResponse;
import com.orvix.api.mentorship.service.BookedSessionService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
public class SessionController {

    private final BookedSessionService bookedSessionService;

    public SessionController(BookedSessionService bookedSessionService) {
        this.bookedSessionService = bookedSessionService;
    }

    private UUID getUserId() {
        return UUID.fromString((String) SecurityContextHolder.getContext().getAuthentication().getPrincipal());
    }

    @GetMapping("/api/v1/sessions")
    public ResponseEntity<List<BookedSessionResponse>> getEngineerSessions() {
        return ResponseEntity.ok(bookedSessionService.getEngineerSessions(getUserId()));
    }

    @GetMapping("/api/v1/sessions/{id}")
    public ResponseEntity<BookedSessionResponse> getSessionById(@PathVariable UUID id) {
        return ResponseEntity.ok(bookedSessionService.getSessionById(getUserId(), id));
    }

    @GetMapping("/api/v1/mentor/sessions")
    public ResponseEntity<List<BookedSessionResponse>> getMentorSessions() {
        return ResponseEntity.ok(bookedSessionService.getMentorSessions(getUserId()));
    }
}

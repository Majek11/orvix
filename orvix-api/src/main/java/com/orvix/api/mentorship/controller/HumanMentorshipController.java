package com.orvix.api.mentorship.controller;

import com.orvix.api.mentorship.dto.*;
import com.orvix.api.mentorship.service.HumanMentorshipService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/mentors")
public class HumanMentorshipController {

    private final HumanMentorshipService mentorshipService;

    public HumanMentorshipController(HumanMentorshipService mentorshipService) {
        this.mentorshipService = mentorshipService;
    }

    private UUID getUserId() {
        return UUID.fromString((String) SecurityContextHolder.getContext().getAuthentication().getPrincipal());
    }

    @GetMapping
    public ResponseEntity<List<HumanMentorResponse>> getPublishedMentors() {
        return ResponseEntity.ok(mentorshipService.getPublishedMentors());
    }

    @GetMapping("/{id}")
    public ResponseEntity<HumanMentorResponse> getMentorById(@PathVariable UUID id) {
        return ResponseEntity.ok(mentorshipService.getMentorById(getUserId(), id));
    }

    @GetMapping("/me")
    public ResponseEntity<HumanMentorResponse> getMyMentorProfile() {
        return ResponseEntity.ok(mentorshipService.getOrCreateMyMentorProfile(getUserId()));
    }

    @PutMapping("/me")
    public ResponseEntity<HumanMentorResponse> updateMentorProfile(@RequestBody UpdateMentorProfileRequest request) {
        return ResponseEntity.ok(mentorshipService.updateMentorProfile(getUserId(), request));
    }

    @PostMapping("/me/scheduling/connect")
    public ResponseEntity<HumanMentorResponse> connectScheduling(@RequestBody ConnectSchedulingRequest request) {
        return ResponseEntity.ok(mentorshipService.connectScheduling(getUserId(), request));
    }

    @GetMapping("/{id}/booking")
    public ResponseEntity<BookingContextResponse> getBookingContext(@PathVariable UUID id) {
        return ResponseEntity.ok(mentorshipService.getBookingContext(getUserId(), id));
    }

    @PostMapping("/{id}/book")
    public ResponseEntity<BookedSessionResponse> bookSession(@PathVariable UUID id,
                                                              @RequestBody CreateBookingContextRequest request) {
        return ResponseEntity.ok(mentorshipService.createBooking(getUserId(), id, request));
    }
}

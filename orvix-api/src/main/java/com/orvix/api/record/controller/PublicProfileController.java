package com.orvix.api.record.controller;

import com.orvix.api.record.service.PublicProfileService;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/** The engineer's public-record settings, and the public page's read endpoint (no sign-in needed). */
@RestController
public class PublicProfileController {

    private final PublicProfileService service;

    public PublicProfileController(PublicProfileService service) {
        this.service = service;
    }

    @GetMapping("/api/v1/engineer/public-profile")
    public PublicProfileService.Settings settings(@AuthenticationPrincipal String userId) {
        return service.settings(UUID.fromString(userId));
    }

    @PutMapping("/api/v1/engineer/public-profile")
    public PublicProfileService.Settings update(@AuthenticationPrincipal String userId,
                                                @RequestBody PublicProfileService.SettingsRequest request) {
        return service.update(UUID.fromString(userId), request);
    }

    @GetMapping("/api/v1/public/engineers/{handle}")
    public PublicProfileService.PublicRecord publicRecord(@PathVariable String handle) {
        return service.publicRecord(handle);
    }
}

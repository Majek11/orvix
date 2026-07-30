package com.orvix.api.identity.controller;

import com.orvix.api.identity.dto.JourneyResponse;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.exception.IdentityException;
import com.orvix.api.identity.repository.UserRepository;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/engineer")
public class EngineerController {

    private final UserRepository userRepository;

    public EngineerController(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    @GetMapping("/journey")
    public JourneyResponse getJourney() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        UUID userId = UUID.fromString(userIdStr);
        
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IdentityException("User not found"));
                
        String name = user.getEmail().split("@")[0];
        name = name.substring(0, 1).toUpperCase() + name.substring(1);
        
        return new JourneyResponse(
                name,
                "Engineering Decisions",
                "15 Minutes",
                false
        );
    }
}

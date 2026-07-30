package com.orvix.api.identity.controller;

import com.orvix.api.identity.dto.SignupRequest;
import com.orvix.api.identity.dto.SignupResponse;
import com.orvix.api.identity.service.IdentityService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class IdentityController {

    private final IdentityService identityService;

    public IdentityController(IdentityService identityService) {
        this.identityService = identityService;
    }

    @PostMapping("/signup")
    @ResponseStatus(HttpStatus.CREATED)
    public SignupResponse signup(@RequestBody SignupRequest request) {
        return identityService.signup(request);
    }

    @PostMapping("/login")
    @ResponseStatus(HttpStatus.OK)
    public com.orvix.api.identity.dto.LoginResponse login(@RequestBody com.orvix.api.identity.dto.LoginRequest request) {
        return identityService.login(request);
    }
}

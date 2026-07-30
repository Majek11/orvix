package com.orvix.api.identity.service;

import com.orvix.api.config.JwtService;
import com.orvix.api.identity.dto.SignupRequest;
import com.orvix.api.identity.dto.SignupResponse;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.exception.IdentityException;
import com.orvix.api.identity.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class IdentityService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    // Simple email regex for Version One
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[A-Za-z0-9+_.-]+@(.+)$");

    public IdentityService(UserRepository userRepository, PasswordEncoder passwordEncoder, JwtService jwtService) {
        this.userRepository = userRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public SignupResponse signup(SignupRequest request) {
        if (request.email() == null || !EMAIL_PATTERN.matcher(request.email()).matches()) {
            throw new IdentityException("Invalid email address.");
        }
        if (request.password() == null || request.password().length() < 8) {
            throw new IdentityException("Password must be at least 8 characters long.");
        }
        if (userRepository.existsByEmail(request.email())) {
            throw new IdentityException("Email is already in use.");
        }

        User user = new User();
        user.setId(UUID.randomUUID());
        user.setEmail(request.email());
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setCreatedAt(LocalDateTime.now());

        userRepository.save(user);

        String token = jwtService.generateToken(user.getId());
        return new SignupResponse(token);
    }

    @Transactional(readOnly = true)
    public com.orvix.api.identity.dto.LoginResponse login(com.orvix.api.identity.dto.LoginRequest request) {
        User user = userRepository.findByEmail(request.email())
                .orElseThrow(() -> new IdentityException("Invalid email or password."));
                
        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new IdentityException("Invalid email or password.");
        }
        
        String token = jwtService.generateToken(user.getId());
        return new com.orvix.api.identity.dto.LoginResponse(token);
    }
}

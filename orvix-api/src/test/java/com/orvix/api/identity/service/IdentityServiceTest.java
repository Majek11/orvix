package com.orvix.api.identity.service;

import com.orvix.api.config.JwtService;
import com.orvix.api.identity.dto.SignupRequest;
import com.orvix.api.identity.dto.SignupResponse;
import com.orvix.api.identity.exception.IdentityException;
import com.orvix.api.identity.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

class IdentityServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    private JwtService jwtService;

    private IdentityService identityService;

    @BeforeEach
    void setUp() throws Exception {
        MockitoAnnotations.openMocks(this);
        jwtService = new JwtService();
        var secretField = JwtService.class.getDeclaredField("secret");
        secretField.setAccessible(true);
        secretField.set(jwtService, "404E635266556A586E3272357538782F413F4428472B4B6250645367566B5970");
        
        var expField = JwtService.class.getDeclaredField("jwtExpiration");
        expField.setAccessible(true);
        expField.set(jwtService, 86400000L);
        
        identityService = new IdentityService(userRepository, passwordEncoder, jwtService);
    }

    @Test
    void shouldSignupSuccessfully() {
        SignupRequest request = new SignupRequest("test@example.com", "password123");
        when(userRepository.existsByEmail(request.email())).thenReturn(false);
        when(passwordEncoder.encode(request.password())).thenReturn("hashed_password");
        SignupResponse response = identityService.signup(request);

        assertThat(response.token()).isNotNull();
    }

    @Test
    void shouldRejectInvalidEmail() {
        SignupRequest request = new SignupRequest("invalid_email", "password123");
        
        assertThatThrownBy(() -> identityService.signup(request))
                .isInstanceOf(IdentityException.class)
                .hasMessage("Invalid email address.");
    }

    @Test
    void shouldRejectWeakPassword() {
        SignupRequest request = new SignupRequest("test@example.com", "short");

        assertThatThrownBy(() -> identityService.signup(request))
                .isInstanceOf(IdentityException.class)
                .hasMessage("Password must be at least 8 characters long.");
    }

    @Test
    void shouldRejectDuplicateEmail() {
        SignupRequest request = new SignupRequest("duplicate@example.com", "password123");
        when(userRepository.existsByEmail(request.email())).thenReturn(true);

        assertThatThrownBy(() -> identityService.signup(request))
                .isInstanceOf(IdentityException.class)
                .hasMessage("Email is already in use.");
    }
}

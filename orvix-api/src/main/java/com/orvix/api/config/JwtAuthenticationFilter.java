package com.orvix.api.config;

import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

/**
 * Authenticates a request from its Bearer access token.
 *
 * <p>The token's signature and expiry are checked first; then the user is loaded from the database,
 * which is authoritative for everything else:
 * <ul>
 *   <li>the token's {@code tv} claim must equal {@code users.token_version} (bumped on password
 *       reset and role change), so revocation takes effect on the next request;</li>
 *   <li>the granted role is the user's <b>current DB role</b>, never the token's claim;</li>
 *   <li>only verified accounts receive the {@code VERIFIED} authority that protected endpoints
 *       require (SecurityConfig), so an unverified account cannot use the app even with a valid
 *       token issued before this policy.</li>
 * </ul>
 */
@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    public static final String VERIFIED = "VERIFIED";

    private final JwtService jwtService;
    private final UserRepository userRepository;

    public JwtAuthenticationFilter(JwtService jwtService, UserRepository userRepository) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {

        final String authHeader = request.getHeader("Authorization");
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        String jwt = authHeader.substring(7);
        try {
            String userId = jwtService.extractUserId(jwt);
            if (userId != null && SecurityContextHolder.getContext().getAuthentication() == null
                    && jwtService.isTokenValid(jwt, userId)) {
                User user = userRepository.findById(UUID.fromString(userId)).orElse(null);
                if (user != null && !user.isSuspended() && jwtService.extractTokenVersion(jwt) == user.getTokenVersion()) {
                    List<GrantedAuthority> authorities = new ArrayList<>();
                    authorities.add(new SimpleGrantedAuthority("ROLE_" + user.getRole().name()));
                    if (user.isEmailVerified()) {
                        authorities.add(new SimpleGrantedAuthority(VERIFIED));
                    }
                    UsernamePasswordAuthenticationToken authToken =
                            new UsernamePasswordAuthenticationToken(userId, null, authorities);
                    authToken.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                    SecurityContextHolder.getContext().setAuthentication(authToken);
                }
            }
        } catch (Exception e) {
            // Invalid, expired or revoked token: the request continues unauthenticated (401 if protected).
        }

        filterChain.doFilter(request, response);
    }
}

package com.orvix.api.admin;

import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Admin console authorization. Controllers also carry {@code hasRole('ADMIN')}, but the database role
 * is authoritative: every admin service call checks it here.
 */
@Component
public class AdminAccess {

    private final UserRepository userRepository;

    public AdminAccess(UserRepository userRepository) {
        this.userRepository = userRepository;
    }

    public User requireAdmin(UUID userId) {
        User user = userId == null ? null : userRepository.findById(userId).orElse(null);
        if (user == null || user.getRole() != Role.ADMIN || user.isSuspended()) {
            throw new AccessDeniedException("Only administrators can use the admin console.");
        }
        return user;
    }

    static String displayName(User u) {
        if (u == null) return null;
        if (u.getFirstName() != null && !u.getFirstName().isBlank()) {
            return u.getFirstName() + (u.getLastName() != null && !u.getLastName().isBlank() ? " " + u.getLastName() : "");
        }
        return u.getEmail().split("@")[0];
    }
}

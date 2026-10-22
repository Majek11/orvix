package com.orvix.api.mentorship.service;

import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.audit.service.AuditService;
import com.orvix.api.mentorship.dto.HumanMentorResponse;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.MentorApprovalStatus;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.UUID;

/**
 * Curated mentors: administrators review mentor profiles. This is the only code that changes a
 * profile's approval state. The check is on the caller's DATABASE role, independent of the
 * controller's @PreAuthorize, so the rule holds however the service is reached.
 */
@Service
public class MentorApprovalService {

    static final int MAX_NOTE = 500;

    private final HumanMentorProfileRepository profileRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public MentorApprovalService(HumanMentorProfileRepository profileRepository, UserRepository userRepository,
                                 AuditService auditService) {
        this.profileRepository = profileRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    private void requireAdmin(UUID userId) {
        User user = userRepository.findById(userId).orElse(null);
        if (user == null || user.getRole() != Role.ADMIN) {
            throw new AccessDeniedException("Only administrators can review mentor profiles.");
        }
    }

    @Transactional(readOnly = true)
    public List<HumanMentorResponse> list(UUID adminId, MentorApprovalStatus status) {
        requireAdmin(adminId);
        return profileRepository.findByApprovalStatusOrderByUpdatedAtAsc(status).stream()
                .map(p -> HumanMentorResponse.from(p, displayName(p.getUserId()), true))
                .toList();
    }

    @Transactional
    public HumanMentorResponse approve(UUID adminId, UUID profileId, String note) {
        requireAdmin(adminId);
        HumanMentorProfile profile = load(profileId);
        if (profile.getHeadline() == null || profile.getHeadline().isBlank()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The profile has no headline yet; it cannot be approved.");
        }
        return decide(adminId, profile, MentorApprovalStatus.APPROVED, note, "Mentor Approved");
    }

    @Transactional
    public HumanMentorResponse reject(UUID adminId, UUID profileId, String note) {
        requireAdmin(adminId);
        if (note == null || note.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Give the mentor a reason.");
        }
        return decide(adminId, load(profileId), MentorApprovalStatus.REJECTED, note, "Mentor Rejected");
    }

    @Transactional
    public HumanMentorResponse suspend(UUID adminId, UUID profileId, String note) {
        requireAdmin(adminId);
        if (note == null || note.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Record why the mentor is suspended.");
        }
        return decide(adminId, load(profileId), MentorApprovalStatus.SUSPENDED, note, "Mentor Suspended");
    }

    private HumanMentorResponse decide(UUID adminId, HumanMentorProfile profile, MentorApprovalStatus status,
                                       String note, String auditEvent) {
        String trimmed = note == null ? null : note.trim();
        if (trimmed != null && trimmed.length() > MAX_NOTE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The note must be at most " + MAX_NOTE + " characters.");
        }
        profile.review(status, adminId, trimmed == null || trimmed.isEmpty() ? null : trimmed);
        HumanMentorProfile saved = profileRepository.save(profile);
        // Admins may review their own profile (they hold the authority); it is always audited.
        String self = adminId.equals(profile.getUserId()) ? " (own profile)" : "";
        auditService.logAdminAction(adminId, auditEvent + self, "MENTOR_PROFILE", profile.getId(),
                displayName(profile.getUserId()) + (trimmed == null || trimmed.isEmpty() ? "" : ": " + trimmed));
        return HumanMentorResponse.from(saved, displayName(saved.getUserId()), true);
    }

    private HumanMentorProfile load(UUID profileId) {
        return profileRepository.findById(profileId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mentor profile not found."));
    }

    private String displayName(UUID userId) {
        return userRepository.findById(userId)
                .map(u -> u.getFirstName() != null && !u.getFirstName().isBlank()
                        ? u.getFirstName() + (u.getLastName() != null ? " " + u.getLastName() : "")
                        : u.getEmail().split("@")[0])
                .orElse("Mentor");
    }
}

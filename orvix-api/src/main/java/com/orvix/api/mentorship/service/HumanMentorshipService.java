package com.orvix.api.mentorship.service;

import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.dto.*;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.MentorExpertise;
import com.orvix.api.mentorship.entity.MentoringTopic;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.repository.ExperienceFeedbackRepository;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class HumanMentorshipService {

    private final HumanMentorProfileRepository mentorProfileRepository;
    private final UserRepository userRepository;
    private final BookedSessionService bookedSessionService;
    private final com.orvix.api.experience.repository.SubmissionRepository submissionRepository;
    private final com.orvix.api.experience.repository.ExperienceRepository experienceRepository;
    /** Null in unit tests that do not cover paid sessions. */
    private final com.orvix.api.billing.service.SessionPaymentService payments;

    @org.springframework.beans.factory.annotation.Autowired
    public HumanMentorshipService(HumanMentorProfileRepository mentorProfileRepository,
                                  UserRepository userRepository,
                                  BookedSessionService bookedSessionService,
                                  com.orvix.api.experience.repository.SubmissionRepository submissionRepository,
                                  com.orvix.api.experience.repository.ExperienceRepository experienceRepository,
                                  com.orvix.api.billing.service.SessionPaymentService payments) {
        this.mentorProfileRepository = mentorProfileRepository;
        this.userRepository = userRepository;
        this.bookedSessionService = bookedSessionService;
        this.submissionRepository = submissionRepository;
        this.experienceRepository = experienceRepository;
        this.payments = payments;
    }

    /** For tests that do not exercise the engineer's linked work or paid sessions. */
    HumanMentorshipService(HumanMentorProfileRepository mentorProfileRepository,
                           UserRepository userRepository,
                           BookedSessionService bookedSessionService) {
        this(mentorProfileRepository, userRepository, bookedSessionService, null, null, null);
    }

    /** Free mentors can always be booked; paid ones only once they can receive payouts. */
    private boolean bookable(HumanMentorProfile profile) {
        if (!profile.canAcceptBookings()) return false;
        return !profile.isPaid() || (payments != null && payments.payoutReady(profile.getUserId()));
    }

    /**
     * A profile is visible to others only when published AND approved by an administrator (curated
     * mentors). The owner always sees their own (N10: unapproved profiles also carry the scheduling URL).
     */
    private HumanMentorProfile publishedOrOwn(UUID currentUserId, UUID mentorId) {
        HumanMentorProfile profile = mentorProfileRepository.findById(mentorId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor not found."));
        boolean discoverable = Boolean.TRUE.equals(profile.getPublished()) && profile.isApproved();
        if (!discoverable && !profile.getUserId().equals(currentUserId)) {
            throw new IllegalArgumentException("Mentor not found.");
        }
        return profile;
    }

    @Transactional(readOnly = true)
    public List<HumanMentorResponse> getPublishedMentors() {
        return mentorProfileRepository.findDiscoverable().stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public HumanMentorResponse getMentorById(UUID currentUserId, UUID mentorId) {
        HumanMentorProfile profile = publishedOrOwn(currentUserId, mentorId);
        return toResponse(profile, profile.getUserId().equals(currentUserId));
    }

    @Transactional
    public HumanMentorResponse getOrCreateMyMentorProfile(UUID userId) {
        HumanMentorProfile profile = mentorProfileRepository.findByUserId(userId)
                .orElseGet(() -> {
                    User user = userRepository.findById(userId)
                            .orElseThrow(() -> new IllegalArgumentException("User not found."));
                    String name = getUserFullName(user);
                    // Start blank: the mentor writes their own profile before publishing.
                    // Pre-filled titles would be published as if the mentor had written them.
                    HumanMentorProfile newProfile = new HumanMentorProfile(userId, "", "", "", "", 0);
                    return mentorProfileRepository.save(newProfile);
                });

        return toResponse(profile, true);
    }

    @Transactional
    public HumanMentorResponse updateMentorProfile(UUID userId, UpdateMentorProfileRequest request) {
        HumanMentorProfile profile = mentorProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor profile not found for user."));

        // Re-approval policy: the claims an administrator checked (headline, company, role, years of
        // experience) send an approved profile back to review when they change. Bio, topics and the
        // publish toggle do not. The approval state itself is never taken from the request.
        boolean material =
                changed(request.headline(), profile.getHeadline())
                || changed(request.company(), profile.getCompany())
                || changed(request.role(), profile.getRole())
                || (request.yearsExperience() != null && !request.yearsExperience().equals(profile.getYearsExperience()));

        if (request.headline() != null) profile.setHeadline(request.headline());
        if (request.bio() != null) profile.setBio(request.bio());
        if (request.company() != null) profile.setCompany(request.company());
        if (request.role() != null) profile.setRole(request.role());
        if (request.yearsExperience() != null) profile.setYearsExperience(request.yearsExperience());
        if (material) profile.requireReapproval();
        if (request.isPublished() != null) profile.setPublished(request.isPublished());
        if (request.sessionPriceNaira() != null) {
            long naira = request.sessionPriceNaira();
            long minor = naira * 100;
            if (naira != 0 && (minor < com.orvix.api.billing.service.SessionPaymentService.MIN_PRICE_MINOR
                    || minor > com.orvix.api.billing.service.SessionPaymentService.MAX_PRICE_MINOR)) {
                throw new IllegalArgumentException("Set a price between ₦1,000 and ₦1,000,000, or 0 for free sessions.");
            }
            profile.setSessionPrice(minor, com.orvix.api.billing.service.SessionPaymentService.CURRENCY);
        }

        if (request.topics() != null) {
            profile.getExpertiseList().clear();
            for (String topic : request.topics()) {
                profile.getExpertiseList().add(new MentorExpertise(profile, topic));
            }
        }

        profile.setUpdatedAt(OffsetDateTime.now());
        HumanMentorProfile saved = mentorProfileRepository.save(profile);
        return toResponse(saved, true);
    }

    @Transactional
    public HumanMentorResponse connectScheduling(UUID userId, ConnectSchedulingRequest request) {
        HumanMentorProfile profile = mentorProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor profile not found."));

        if (request.calendlyUrl() == null || request.calendlyUrl().isBlank()) {
            throw new IllegalArgumentException("Scheduling URL is required.");
        }
        if (!request.calendlyUrl().startsWith("https://")) {
            throw new IllegalArgumentException("The scheduling URL must start with https://.");
        }
        // Engineers are sent to this link, so a new one needs an administrator's review.
        if (!request.calendlyUrl().equals(profile.getCalendlyUrl())) {
            profile.requireReapproval();
        }

        profile.setCalendlyUrl(request.calendlyUrl());
        if (request.calendlyUserUri() != null) {
            profile.setCalendlyUserUri(request.calendlyUserUri());
        }
        profile.setSchedulingConnected(true);
        profile.setUpdatedAt(OffsetDateTime.now());

        HumanMentorProfile saved = mentorProfileRepository.save(profile);
        return toResponse(saved, true);
    }

    @Transactional(readOnly = true)
    public BookingContextResponse getBookingContext(UUID engineerId, UUID mentorId) {
        HumanMentorProfile mentor = publishedOrOwn(engineerId, mentorId);

        if (engineerId.equals(mentor.getUserId())) {
            throw new IllegalArgumentException("You cannot book a mentorship session with yourself.");
        }

        User mentorUser = userRepository.findById(mentor.getUserId()).orElse(null);
        String mentorName = mentorUser != null ? getUserFullName(mentorUser) : "Mentor";

        List<String> topics = Arrays.stream(MentoringTopic.values())
                .map(MentoringTopic::name)
                .collect(Collectors.toList());

        return new BookingContextResponse(
                mentor.getId(),
                mentor.getUserId(),
                mentorName,
                mentor.getHeadline(),
                mentor.getCompany(),
                mentor.getCalendlyUrl(),
                bookable(mentor),
                mentor.getSessionPriceMinor(),
                topics,
                activeExperience(engineerId)
        );
    }

    /**
     * The challenge the engineer most recently submitted work for, so they can link it to the
     * booking and the mentor sees that challenge, submission and its reviews in the call.
     */
    private BookingContextResponse.ActiveExperienceDTO activeExperience(UUID engineerId) {
        if (submissionRepository == null || experienceRepository == null) return null;
        return submissionRepository.findByUserId(engineerId).stream()
                .max(java.util.Comparator.comparing(com.orvix.api.experience.entity.Submission::getCreatedAt))
                .flatMap(sub -> experienceRepository.findById(sub.getExperienceId()))
                .map(exp -> new BookingContextResponse.ActiveExperienceDTO(exp.getId(), exp.getTitle(), exp.getPrompt()))
                .orElse(null);
    }

    /**
     * Records a booking. A paid booking is saved awaiting payment (its own transaction), then the
     * Paystack checkout is opened with no transaction held; the response carries the paymentUrl.
     */
    public BookedSessionResponse createBooking(UUID engineerId, UUID mentorId, CreateBookingContextRequest request) {
        HumanMentorProfile mentor = mentorProfileRepository.findById(mentorId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor not found."));

        if (!bookable(mentor)) {
            throw new IllegalStateException("Booking isn't available for this mentor yet.");
        }

        if (engineerId.equals(mentor.getUserId())) {
            throw new IllegalArgumentException("You cannot book a mentorship session with yourself.");
        }

        BookedSessionResponse created = bookedSessionService.createSession(engineerId, mentor, request);
        if (mentor.isPaid() && payments != null) {
            payments.startCheckout(created.id());
            return bookedSessionService.getSessionById(engineerId, created.id());
        }
        return created;
    }

    private HumanMentorResponse toResponse(HumanMentorProfile profile) {
        return toResponse(profile, false);
    }

    /** The administrator's note is shown to the profile's owner only. */
    private HumanMentorResponse toResponse(HumanMentorProfile profile, boolean forOwner) {
        User user = userRepository.findById(profile.getUserId()).orElse(null);
        String name = user != null ? getUserFullName(user) : "Mentor";
        return HumanMentorResponse.from(profile, name, forOwner, bookable(profile));
    }

    private String getUserFullName(User user) {
        if (user.getFirstName() != null && !user.getFirstName().isBlank()) {
            return user.getFirstName() + (user.getLastName() != null ? " " + user.getLastName() : "");
        }
        return user.getEmail().split("@")[0];
    }

    private static boolean changed(String requested, String current) {
        return requested != null && !requested.equals(current);
    }
}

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

    public HumanMentorshipService(HumanMentorProfileRepository mentorProfileRepository,
                                  UserRepository userRepository,
                                  BookedSessionService bookedSessionService) {
        this.mentorProfileRepository = mentorProfileRepository;
        this.userRepository = userRepository;
        this.bookedSessionService = bookedSessionService;
    }

    @Transactional(readOnly = true)
    public List<HumanMentorResponse> getPublishedMentors() {
        return mentorProfileRepository.findByIsPublishedTrue().stream()
                .map(this::toResponse)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public HumanMentorResponse getMentorById(UUID mentorId) {
        HumanMentorProfile profile = mentorProfileRepository.findById(mentorId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor profile not found."));
        return toResponse(profile);
    }

    @Transactional
    public HumanMentorResponse getOrCreateMyMentorProfile(UUID userId) {
        HumanMentorProfile profile = mentorProfileRepository.findByUserId(userId)
                .orElseGet(() -> {
                    User user = userRepository.findById(userId)
                            .orElseThrow(() -> new IllegalArgumentException("User not found."));
                    String name = getUserFullName(user);
                    HumanMentorProfile newProfile = new HumanMentorProfile(
                            userId,
                            "Senior Engineer & Mentor",
                            "Experienced software engineer offering technical mentorship.",
                            "Orvix",
                            "Staff Engineer",
                            5
                    );
                    return mentorProfileRepository.save(newProfile);
                });

        return toResponse(profile);
    }

    @Transactional
    public HumanMentorResponse updateMentorProfile(UUID userId, UpdateMentorProfileRequest request) {
        HumanMentorProfile profile = mentorProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor profile not found for user."));

        if (request.headline() != null) profile.setHeadline(request.headline());
        if (request.bio() != null) profile.setBio(request.bio());
        if (request.company() != null) profile.setCompany(request.company());
        if (request.role() != null) profile.setRole(request.role());
        if (request.yearsExperience() != null) profile.setYearsExperience(request.yearsExperience());
        if (request.isPublished() != null) profile.setPublished(request.isPublished());

        if (request.topics() != null) {
            profile.getExpertiseList().clear();
            for (String topic : request.topics()) {
                profile.getExpertiseList().add(new MentorExpertise(profile, topic));
            }
        }

        profile.setUpdatedAt(OffsetDateTime.now());
        HumanMentorProfile saved = mentorProfileRepository.save(profile);
        return toResponse(saved);
    }

    @Transactional
    public HumanMentorResponse connectScheduling(UUID userId, ConnectSchedulingRequest request) {
        HumanMentorProfile profile = mentorProfileRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor profile not found."));

        if (request.calendlyUrl() == null || request.calendlyUrl().isBlank()) {
            throw new IllegalArgumentException("Scheduling URL is required.");
        }

        profile.setCalendlyUrl(request.calendlyUrl());
        if (request.calendlyUserUri() != null) {
            profile.setCalendlyUserUri(request.calendlyUserUri());
        }
        profile.setSchedulingConnected(true);
        profile.setUpdatedAt(OffsetDateTime.now());

        HumanMentorProfile saved = mentorProfileRepository.save(profile);
        return toResponse(saved);
    }

    @Transactional(readOnly = true)
    public BookingContextResponse getBookingContext(UUID engineerId, UUID mentorId) {
        HumanMentorProfile mentor = mentorProfileRepository.findById(mentorId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor not found."));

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
                mentor.canAcceptBookings(),
                topics,
                null
        );
    }

    @Transactional
    public BookedSessionResponse createBooking(UUID engineerId, UUID mentorId, CreateBookingContextRequest request) {
        HumanMentorProfile mentor = mentorProfileRepository.findById(mentorId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor not found."));

        if (!mentor.canAcceptBookings()) {
            throw new IllegalStateException("Booking isn't available for this mentor yet.");
        }

        if (engineerId.equals(mentor.getUserId())) {
            throw new IllegalArgumentException("You cannot book a mentorship session with yourself.");
        }

        return bookedSessionService.createSession(engineerId, mentor, request);
    }

    private HumanMentorResponse toResponse(HumanMentorProfile profile) {
        User user = userRepository.findById(profile.getUserId()).orElse(null);
        String name = user != null ? getUserFullName(user) : "Mentor";
        return HumanMentorResponse.from(profile, name);
    }

    private String getUserFullName(User user) {
        if (user.getFirstName() != null && !user.getFirstName().isBlank()) {
            return user.getFirstName() + (user.getLastName() != null ? " " + user.getLastName() : "");
        }
        return user.getEmail().split("@")[0];
    }
}

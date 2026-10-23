package com.orvix.api.experience.service;

import com.orvix.api.experience.dto.ExperienceDetailsResponse;
import com.orvix.api.experience.dto.ExperienceSummaryResponse;
import com.orvix.api.experience.dto.SubmitReflectionRequest;
import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.repository.SubmissionRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class ExperienceService {

    private final ExperienceRepository experienceRepository;
    private final SubmissionRepository submissionRepository;
    private final TimelineService timelineService;

    public ExperienceService(ExperienceRepository experienceRepository, SubmissionRepository submissionRepository, TimelineService timelineService) {
        this.experienceRepository = experienceRepository;
        this.submissionRepository = submissionRepository;
        this.timelineService = timelineService;
    }

    @Transactional(readOnly = true)
    public List<ExperienceSummaryResponse> getExperiences(UUID userId) {
        // Published scenarios, plus archived ones this engineer already answered (their work stays visible).
        return experienceRepository.findByPublicationInOrderByCreatedAtAsc(List.of("PUBLISHED", "ARCHIVED")).stream()
                .map(exp -> {
                    boolean completed = submissionRepository.findByUserIdAndExperienceId(userId, exp.getId()).isPresent();
                    return completed || "PUBLISHED".equals(exp.getPublication())
                            ? new ExperienceSummaryResponse(exp.getId(), exp.getTitle(), completed) : null;
                })
                .filter(java.util.Objects::nonNull)
                .collect(Collectors.toList());
    }

    @Transactional(readOnly = true)
    public ExperienceDetailsResponse getExperienceDetails(UUID userId, UUID experienceId) {
        Experience exp = experienceRepository.findById(experienceId)
                .filter(e -> !"DRAFT".equals(e.getPublication())) // drafts exist only in the admin editor
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Experience not found"));

        Optional<Submission> submission = submissionRepository.findByUserIdAndExperienceId(userId, experienceId);
        
        return new ExperienceDetailsResponse(
                exp.getId(),
                exp.getTitle(),
                exp.getPrompt(),
                submission.isPresent(),
                submission.map(Submission::getContent).orElse(null)
        );
    }

    @Transactional
    public void submitReflection(UUID userId, UUID experienceId, SubmitReflectionRequest request) {
        Experience exp = experienceRepository.findById(experienceId)
                .filter(e -> !"DRAFT".equals(e.getPublication()))
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Experience not found"));
        if (!"PUBLISHED".equals(exp.getPublication())) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "This scenario is no longer open for submissions.");
        }

        Optional<Submission> existing = submissionRepository.findByUserIdAndExperienceId(userId, experienceId);
        if (existing.isPresent()) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.CONFLICT, "Reflection already submitted for this experience");
        }

        Submission submission = new Submission(
                UUID.randomUUID(),
                userId,
                experienceId,
                request.content(),
                LocalDateTime.now()
        );
        
        submissionRepository.save(submission);
        timelineService.recordEvent(userId, "SUBMITTED_REFLECTION", experienceId);
    }
}

package com.orvix.api.experience.repository;

import com.orvix.api.experience.entity.Submission;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.Optional;
import java.util.List;

public interface SubmissionRepository extends JpaRepository<Submission, UUID> {
    long countByExperienceId(UUID experienceId);

    Optional<Submission> findByUserIdAndExperienceId(UUID userId, UUID experienceId);
    List<Submission> findByUserIdNot(UUID userId);
    List<Submission> findByUserId(UUID userId);
}

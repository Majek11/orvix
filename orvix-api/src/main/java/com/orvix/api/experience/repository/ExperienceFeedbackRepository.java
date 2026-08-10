package com.orvix.api.experience.repository;

import com.orvix.api.experience.entity.ExperienceFeedback;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.Optional;

public interface ExperienceFeedbackRepository extends JpaRepository<ExperienceFeedback, UUID> {
    Optional<ExperienceFeedback> findByUserIdAndWorkId(UUID userId, UUID workId);
}

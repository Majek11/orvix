package com.orvix.api.experience.repository;

import com.orvix.api.experience.entity.JourneyMilestone;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import java.util.List;
import java.util.Optional;

public interface JourneyMilestoneRepository extends JpaRepository<JourneyMilestone, UUID> {
    List<JourneyMilestone> findByUserIdOrderByCreatedAtDesc(UUID userId);
    Optional<JourneyMilestone> findByUserIdAndMilestone(UUID userId, String milestone);
}

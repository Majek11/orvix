package com.orvix.api.experience.repository;

import com.orvix.api.experience.entity.Experience;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface ExperienceRepository extends JpaRepository<Experience, UUID> {

    java.util.List<Experience> findByPublicationInOrderByCreatedAtAsc(java.util.Collection<String> publications);
}

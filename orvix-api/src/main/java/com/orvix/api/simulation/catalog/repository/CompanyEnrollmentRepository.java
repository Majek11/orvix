package com.orvix.api.simulation.catalog.repository;

import com.orvix.api.simulation.catalog.entity.CompanyEnrollment;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.Optional;
import java.util.UUID;

public interface CompanyEnrollmentRepository extends JpaRepository<CompanyEnrollment, UUID> {
    Optional<CompanyEnrollment> findFirstByUserIdOrderByEnrolledAtDesc(UUID userId);
    Optional<CompanyEnrollment> findByUserId(UUID userId);
}

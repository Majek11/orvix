package com.orvix.api.simulation.company.repository;

import com.orvix.api.simulation.company.entity.Company;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface CompanyRepository extends JpaRepository<Company, UUID> {
}

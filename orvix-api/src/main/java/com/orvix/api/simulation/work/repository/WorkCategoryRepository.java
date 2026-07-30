package com.orvix.api.simulation.work.repository;

import com.orvix.api.simulation.work.entity.WorkCategory;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;

public interface WorkCategoryRepository extends JpaRepository<WorkCategory, UUID> {}

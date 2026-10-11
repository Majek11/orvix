package com.orvix.api.company.repository;

import com.orvix.api.company.entity.CompanyHistoryEvent;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface CompanyHistoryEventRepository extends JpaRepository<CompanyHistoryEvent, UUID> {
    List<CompanyHistoryEvent> findByCompanyIdOrderBySortOrder(UUID companyId);
}

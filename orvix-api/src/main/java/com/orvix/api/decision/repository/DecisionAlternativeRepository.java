package com.orvix.api.decision.repository;

import com.orvix.api.decision.entity.DecisionAlternative;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface DecisionAlternativeRepository extends JpaRepository<DecisionAlternative, UUID> {
    List<DecisionAlternative> findByDecisionIdOrderBySortOrderAsc(UUID decisionId);
    void deleteByDecisionId(UUID decisionId);
}

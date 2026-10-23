package com.orvix.api.simulation.repository.repository;

import com.orvix.api.simulation.repository.entity.Repository;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.UUID;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface RepositoryRepository extends JpaRepository<Repository, UUID> {
    @Query("SELECT r FROM Repository r JOIN Product p ON r.productId = p.id WHERE p.companyId = :companyId")
    List<Repository> findByCompanyId(@Param("companyId") UUID companyId);

    List<Repository> findByProductId(UUID productId);
}

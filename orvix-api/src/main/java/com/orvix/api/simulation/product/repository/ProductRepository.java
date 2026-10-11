package com.orvix.api.simulation.product.repository;

import com.orvix.api.simulation.product.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface ProductRepository extends JpaRepository<Product, UUID> {
    List<Product> findByCompanyId(UUID companyId);
    java.util.Optional<Product> findFirstByCompanyId(UUID companyId);
}

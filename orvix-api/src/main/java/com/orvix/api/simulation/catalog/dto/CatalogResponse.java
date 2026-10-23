package com.orvix.api.simulation.catalog.dto;

import java.util.UUID;

public record CatalogResponse(
    UUID id,
    String name,
    String industry,
    String description,
    com.orvix.api.company.dto.CompanyBrandDTO brand
) {}

package com.orvix.api.company.dto;

import java.util.List;
import java.util.UUID;

public record ArchitectureViewDTO(
    UUID productId,
    String productName,
    List<ComponentDTO> components,
    List<RelationshipDTO> relationships
) {
    public record ComponentDTO(
        UUID id,
        String name,
        String componentType,
        String description,
        String technology
    ) {}

    public record RelationshipDTO(
        UUID fromId,
        UUID toId,
        String relationshipType,
        String label
    ) {}
}

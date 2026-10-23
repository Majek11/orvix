package com.orvix.api.content;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** Request and response shapes for the admin decision editor. */
public final class DecisionDtos {

    private DecisionDtos() {}

    public record DecisionRow(UUID id, String title, String companyName, String category, String difficulty,
                              String publication, long proposals, OffsetDateTime updatedAt) {}

    /** A suggested option shown to engineers: id is derived from the label when empty. */
    public record DecisionOption(String id, String label, String summary) {}

    public record DecisionDetail(UUID id, UUID companyId, String title, String category, String difficulty, String industry,
                                 String businessContext, String engineeringContext, String problem, String currentArchitecture,
                                 String constraints, String availableEvidence, List<DecisionOption> options,
                                 String affectedSystems, String relevantCompetencies, String publication, long proposals) {}

    public record DecisionRequest(UUID companyId, String title, String category, String difficulty, String industry,
                                  String businessContext, String engineeringContext, String problem, String currentArchitecture,
                                  String constraints, String availableEvidence, List<DecisionOption> options,
                                  String affectedSystems, String relevantCompetencies) {}

    public record Option(UUID id, String label) {}

    public record DecisionOptions(List<Option> companies, List<String> categories, List<String> difficulties) {}
}

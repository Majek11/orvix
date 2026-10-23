package com.orvix.api.content;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** Request and response shapes for the admin incident editor. */
public final class IncidentDtos {

    private IncidentDtos() {}

    public record IncidentRow(UUID id, String title, String companyName, String incidentType, String severity,
                              String publication, long started, OffsetDateTime updatedAt) {}

    public record Evidence(String evidenceType, String title, String content) {}

    public record IncidentDetail(UUID id, UUID companyId, UUID productId, String title, String incidentType, String severity,
                                 String symptoms, String impact, String expectedRootCause, String validMitigation,
                                 String learningObjectives, UUID permanentFixTicketId, String publication, long started,
                                 List<Evidence> evidence) {}

    public record IncidentRequest(UUID companyId, UUID productId, String title, String incidentType, String severity,
                                  String symptoms, String impact, String expectedRootCause, String validMitigation,
                                  String learningObjectives, UUID permanentFixTicketId, List<Evidence> evidence) {}

    public record Option(UUID id, String label) {}

    public record CompanyOption(UUID id, String name, List<Option> products, List<Option> tickets) {}

    public record IncidentOptions(List<CompanyOption> companies, List<String> incidentTypes, List<String> severities,
                                  List<String> evidenceTypes) {}
}

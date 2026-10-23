package com.orvix.api.content;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** Request and response shapes for the admin ticket editor. */
public final class TicketDtos {

    private TicketDtos() {}

    public record TicketRow(UUID id, String title, String companyName, String teamName, String sprintTitle,
                            String category, String difficulty, int sequence, String publication,
                            long startedBy, LocalDateTime updatedAt) {}

    public record Note(String authorRole, String content) {}

    public record Requirement(String requirementType, String description) {}

    public record TicketDetail(UUID id, UUID companyId, UUID teamId, UUID sprintId, UUID repositoryId, UUID categoryId,
                               String title, String description, String businessContext, String engineeringContext,
                               String requirements, int estimatedMinutes, String difficulty, int sequence,
                               String publication, long startedBy, List<String> acceptanceCriteria,
                               List<Note> notes, List<Requirement> completionRequirements) {}

    public record TicketRequest(UUID sprintId, UUID repositoryId, UUID categoryId, String title, String description,
                                String businessContext, String engineeringContext, String requirements,
                                Integer estimatedMinutes, String difficulty, Integer sequence,
                                List<String> acceptanceCriteria, List<Note> notes,
                                List<Requirement> completionRequirements) {}

    public record PublicationRequest(String publication) {}

    public record Option(UUID id, String label) {}

    public record TeamOption(UUID id, String name, List<Option> sprints) {}

    public record RepositoryOption(UUID id, String name, String language, String framework, String productName) {}

    public record CompanyOption(UUID id, String name, List<TeamOption> teams, List<RepositoryOption> repositories) {}

    public record TicketOptions(List<CompanyOption> companies, List<Option> categories, List<String> difficulties,
                                List<String> requirementTypes) {}
}

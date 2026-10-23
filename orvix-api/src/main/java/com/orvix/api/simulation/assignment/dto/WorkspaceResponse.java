package com.orvix.api.simulation.assignment.dto;

public record WorkspaceResponse(
    java.util.UUID id,
    CompanyWorkspaceDTO company,
    ProductWorkspaceDTO product,
    RepositoryWorkspaceDTO repository,
    WorkAssignmentDTO assignment,
    NextTicketDTO next
) {
    /**
     * currentFinished: the ticket was approved or merged. nextTitle: what "Start next ticket" gives,
     * or null when the company has no ticket left for this engineer.
     */
    public record NextTicketDTO(boolean currentFinished, String nextTitle) {}
    public record CompanyWorkspaceDTO(String name, String teamName) {}
    public record ProductWorkspaceDTO(String name, String description) {}
    public record RepositoryWorkspaceDTO(String name, String language, String framework) {}
    public record WorkAssignmentDTO(
        String category,
        String title,
        String description,
        String businessContext,
        String engineeringContext,
        String requirements,
        Integer estimatedMinutes,
        String difficulty,
        java.util.List<String> acceptanceCriteria,
        java.util.List<String> engineeringNotes,
        java.util.List<String> completionRequirements
    ) {}
}

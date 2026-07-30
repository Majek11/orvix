package com.orvix.api.simulation.assignment.dto;

public record WorkspaceResponse(
    CompanyWorkspaceDTO company,
    ProductWorkspaceDTO product,
    RepositoryWorkspaceDTO repository,
    TaskWorkspaceDTO task
) {
    public record CompanyWorkspaceDTO(String name, String teamName) {}
    public record ProductWorkspaceDTO(String name, String description) {}
    public record RepositoryWorkspaceDTO(String name, String language, String framework) {}
    public record TaskWorkspaceDTO(
        String title,
        String priority,
        String difficulty,
        String problemStatement,
        String technicalContext,
        String acceptanceCriteria,
        String engineeringNotes
    ) {}
}

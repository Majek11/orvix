package com.orvix.api.simulation.assignment.dto;

public record WorkspaceResponse(
    java.util.UUID id,
    CompanyWorkspaceDTO company,
    ProductWorkspaceDTO product,
    RepositoryWorkspaceDTO repository,
    WorkAssignmentDTO assignment
) {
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

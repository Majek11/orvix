package com.orvix.api.simulation.assignment.dto;

public record SimulationResponse(
    CompanyDTO company,
    TeamDTO team,
    SprintDTO sprint,
    AssignmentDTO assignment
) {
    public record CompanyDTO(String name, String industry) {}
    public record TeamDTO(String name) {}
    public record SprintDTO(String title, String goal) {}
    public record AssignmentDTO(String taskTitle, String difficulty) {}
}

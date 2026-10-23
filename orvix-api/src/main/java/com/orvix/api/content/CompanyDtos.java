package com.orvix.api.content;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/** Request and response shapes for the admin company editor (company, teams, sprints, products, repositories). */
public final class CompanyDtos {

    private CompanyDtos() {}

    public record CompanyRow(UUID id, String name, String industry, String tagline, String brandColor, String publication,
                             int teams, int sprints, long publishedTickets, long engineers, LocalDateTime updatedAt) {}

    public record SprintDetail(UUID id, String title, String goal, String status, LocalDate startDate, LocalDate endDate, long tickets) {}

    public record TeamDetail(UUID id, String name, String description, String responsibilities, String currentInitiative,
                             List<SprintDetail> sprints) {}

    public record RepositoryDetail(UUID id, String name, String language, String framework, long tickets) {}

    public record ProductDetail(UUID id, String name, String description, String businessPurpose, String targetUsers,
                                String technicalContext, String architectureOverview, List<RepositoryDetail> repositories) {}

    public record CompanyDetail(UUID id, String name, String industry, String description, String mission,
                                String engineeringCulture, String technicalPhilosophy, String tagline, String brandColor,
                                String headquarters, Integer foundedYear, String employeeCount, String stage, String customers,
                                String techStack, String values, String publication, long engineers, long publishedTickets,
                                List<TeamDetail> teams, List<ProductDetail> products) {}

    public record CompanyRequest(String name, String industry, String description, String mission, String engineeringCulture,
                                 String technicalPhilosophy, String tagline, String brandColor, String headquarters,
                                 Integer foundedYear, String employeeCount, String stage, String customers, String techStack,
                                 String values) {}

    public record TeamRequest(String name, String description, String responsibilities, String currentInitiative) {}

    public record SprintRequest(String title, String goal, String status, LocalDate startDate, LocalDate endDate) {}

    public record ProductRequest(String name, String description, String businessPurpose, String targetUsers,
                                 String technicalContext, String architectureOverview) {}

    public record RepositoryRequest(String name, String language, String framework) {}

    public record CompanyOptions(List<String> industries, List<String> employeeCounts, List<String> stages,
                                 List<String> sprintStatuses, List<String> languages) {}
}

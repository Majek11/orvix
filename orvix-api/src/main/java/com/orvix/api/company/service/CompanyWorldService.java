package com.orvix.api.company.service;

import com.orvix.api.company.dto.*;
import com.orvix.api.company.entity.*;
import com.orvix.api.company.repository.*;
import com.orvix.api.simulation.catalog.entity.CompanyEnrollment;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.product.entity.Product;
import com.orvix.api.simulation.product.repository.ProductRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class CompanyWorldService {

    private final CompanyEnrollmentRepository enrollmentRepository;
    private final CompanyRepository companyRepository;
    private final ProductRepository productRepository;
    private final TeamRepository teamRepository;
    private final EngineeringInitiativeRepository initiativeRepository;
    private final EngineeringConstraintRepository constraintRepository;
    private final ArchitectureComponentRepository componentRepository;
    private final ArchitectureRelationshipRepository relationshipRepository;
    private final CompanyHistoryEventRepository historyRepository;
    private final com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository assignmentRepository;
    private final com.orvix.api.simulation.work.repository.WorkAssignmentRepository ticketRepository;
    private final com.orvix.api.simulation.sprint.repository.SprintRepository sprintRepository;

    public CompanyWorldService(
            CompanyEnrollmentRepository enrollmentRepository,
            CompanyRepository companyRepository,
            ProductRepository productRepository,
            TeamRepository teamRepository,
            EngineeringInitiativeRepository initiativeRepository,
            EngineeringConstraintRepository constraintRepository,
            ArchitectureComponentRepository componentRepository,
            ArchitectureRelationshipRepository relationshipRepository,
            CompanyHistoryEventRepository historyRepository,
            com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository assignmentRepository,
            com.orvix.api.simulation.work.repository.WorkAssignmentRepository ticketRepository,
            com.orvix.api.simulation.sprint.repository.SprintRepository sprintRepository) {
        this.assignmentRepository = assignmentRepository;
        this.ticketRepository = ticketRepository;
        this.sprintRepository = sprintRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.companyRepository = companyRepository;
        this.productRepository = productRepository;
        this.teamRepository = teamRepository;
        this.initiativeRepository = initiativeRepository;
        this.constraintRepository = constraintRepository;
        this.componentRepository = componentRepository;
        this.relationshipRepository = relationshipRepository;
        this.historyRepository = historyRepository;
    }

    private Company getEnrolledCompany(UUID userId) {
        CompanyEnrollment enrollment = enrollmentRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalStateException("You are not enrolled in a company."));
        return companyRepository.findById(enrollment.getCompanyId())
                .orElseThrow(() -> new IllegalStateException("Company not found."));
    }

    /** The team that owns the engineer's current ticket; the company's first team when there is none. */
    private Team myTeam(UUID userId, Company company) {
        return assignmentRepository.findActiveByUserId(userId)
                .map(a -> a.getWorkAssignmentId())
                .flatMap(id -> id == null ? java.util.Optional.empty() : ticketRepository.findById(id))
                .flatMap(w -> sprintRepository.findById(w.getSprintId()))
                .flatMap(s -> teamRepository.findById(s.getTeamId()))
                .filter(t -> company.getId().equals(t.getCompanyId()))
                .orElseGet(() -> teamRepository.findByCompanyId(company.getId()).stream().findFirst().orElse(null));
    }

    @Transactional(readOnly = true)
    public CompanyHomeDTO getCompanyHome(UUID userId) {
        Company company = getEnrolledCompany(userId);

        Team myTeam = myTeam(userId, company);
        TeamSummaryDTO teamDTO = myTeam == null ? null : new TeamSummaryDTO(
                myTeam.getId(), myTeam.getName(), myTeam.getDescription(),
                myTeam.getResponsibilities(), myTeam.getCurrentInitiative());

        // Active initiatives
        List<InitiativeSummaryDTO> initiatives = initiativeRepository
                .findByCompanyId(company.getId()).stream()
                .filter(i -> "ACTIVE".equals(i.getStatus()))
                .map(i -> new InitiativeSummaryDTO(i.getId(), i.getTitle(), i.getDescription(), i.getStatus()))
                .toList();

        // Constraints
        List<String> constraints = constraintRepository
                .findByCompanyIdOrderBySortOrder(company.getId()).stream()
                .map(EngineeringConstraint::getConstraintText)
                .toList();

        // History
        List<HistoryEventDTO> history = historyRepository
                .findByCompanyIdOrderBySortOrder(company.getId()).stream()
                .map(e -> new HistoryEventDTO(e.getTitle(), e.getDescription(), e.getEventDate()))
                .toList();

        return new CompanyHomeDTO(
                company.getId(), company.getName(), company.getIndustry(),
                company.getDescription(), company.getMission(),
                company.getEngineeringCulture(), company.getTechnicalPhilosophy(),
                teamDTO, initiatives, constraints, history, CompanyBrandDTO.of(company));
    }

    @Transactional(readOnly = true)
    public List<ProductOverviewDTO> getProducts(UUID userId) {
        Company company = getEnrolledCompany(userId);
        return productRepository.findByCompanyId(company.getId()).stream()
                .map(p -> toProductOverviewDTO(p))
                .toList();
    }

    @Transactional(readOnly = true)
    public ProductOverviewDTO getProduct(UUID userId, UUID productId) {
        Company company = getEnrolledCompany(userId);
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Product not found."));
        if (!product.getCompanyId().equals(company.getId())) {
            throw new AccessDeniedException("You do not have access to this product.");
        }
        return toProductOverviewDTO(product);
    }

    @Transactional(readOnly = true)
    public List<TeamSummaryDTO> getTeams(UUID userId) {
        Company company = getEnrolledCompany(userId);
        return teamRepository.findByCompanyId(company.getId()).stream()
                .map(t -> new TeamSummaryDTO(t.getId(), t.getName(), t.getDescription(),
                        t.getResponsibilities(), t.getCurrentInitiative()))
                .toList();
    }

    @Transactional(readOnly = true)
    public TeamSummaryDTO getMyTeam(UUID userId) {
        Company company = getEnrolledCompany(userId);
        Team t = myTeam(userId, company);
        if (t == null) throw new IllegalStateException("No team found.");
        return new TeamSummaryDTO(t.getId(), t.getName(), t.getDescription(),
                t.getResponsibilities(), t.getCurrentInitiative());
    }

    @Transactional(readOnly = true)
    public TeamSummaryDTO getTeam(UUID userId, UUID teamId) {
        Company company = getEnrolledCompany(userId);
        Team t = teamRepository.findById(teamId)
                .orElseThrow(() -> new IllegalArgumentException("Team not found."));
        if (!t.getCompanyId().equals(company.getId())) {
            throw new AccessDeniedException("You do not have access to this team.");
        }
        return new TeamSummaryDTO(t.getId(), t.getName(), t.getDescription(),
                t.getResponsibilities(), t.getCurrentInitiative());
    }

    @Transactional(readOnly = true)
    public List<InitiativeSummaryDTO> getInitiatives(UUID userId) {
        Company company = getEnrolledCompany(userId);
        return initiativeRepository.findByCompanyId(company.getId()).stream()
                .map(i -> new InitiativeSummaryDTO(i.getId(), i.getTitle(), i.getDescription(), i.getStatus()))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<String> getConstraints(UUID userId) {
        Company company = getEnrolledCompany(userId);
        return constraintRepository.findByCompanyIdOrderBySortOrder(company.getId()).stream()
                .map(EngineeringConstraint::getConstraintText)
                .toList();
    }

    @Transactional(readOnly = true)
    public ArchitectureViewDTO getArchitecture(UUID userId, UUID productId) {
        Company company = getEnrolledCompany(userId);
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new IllegalArgumentException("Product not found."));
        if (!product.getCompanyId().equals(company.getId())) {
            throw new AccessDeniedException("You do not have access to this product.");
        }

        List<ArchitectureComponent> components = componentRepository.findByProductIdOrderBySortOrder(productId);
        List<UUID> componentIds = components.stream().map(ArchitectureComponent::getId).toList();
        List<ArchitectureRelationship> relationships = componentIds.isEmpty()
                ? List.of()
                : relationshipRepository.findByComponentIds(componentIds);

        List<ArchitectureViewDTO.ComponentDTO> componentDTOs = components.stream()
                .map(c -> new ArchitectureViewDTO.ComponentDTO(c.getId(), c.getName(),
                        c.getComponentType(), c.getDescription(), c.getTechnology()))
                .toList();

        List<ArchitectureViewDTO.RelationshipDTO> relDTOs = relationships.stream()
                .map(r -> new ArchitectureViewDTO.RelationshipDTO(
                        r.getFromComponentId(), r.getToComponentId(),
                        r.getRelationshipType(), r.getLabel()))
                .toList();

        return new ArchitectureViewDTO(product.getId(), product.getName(), componentDTOs, relDTOs);
    }

    private ProductOverviewDTO toProductOverviewDTO(Product p) {
        List<String> constraints = constraintRepository
                .findByProductIdOrderBySortOrder(p.getId()).stream()
                .map(EngineeringConstraint::getConstraintText)
                .toList();
        return new ProductOverviewDTO(p.getId(), p.getName(), p.getDescription(),
                p.getBusinessPurpose(), p.getTargetUsers(), p.getTechnicalContext(),
                p.getArchitectureOverview(), constraints);
    }
}

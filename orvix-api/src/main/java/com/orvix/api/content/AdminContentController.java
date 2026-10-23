package com.orvix.api.content;

import com.orvix.api.common.PageResponse;
import com.orvix.api.content.CompanyDtos.*;
import com.orvix.api.content.DecisionDtos.DecisionDetail;
import com.orvix.api.content.DecisionDtos.DecisionOptions;
import com.orvix.api.content.DecisionDtos.DecisionRequest;
import com.orvix.api.content.DecisionDtos.DecisionRow;
import com.orvix.api.content.IncidentDtos.IncidentDetail;
import com.orvix.api.content.IncidentDtos.IncidentOptions;
import com.orvix.api.content.IncidentDtos.IncidentRequest;
import com.orvix.api.content.IncidentDtos.IncidentRow;
import com.orvix.api.content.ScenarioDtos.ScenarioDetail;
import com.orvix.api.content.ScenarioDtos.ScenarioRequest;
import com.orvix.api.content.ScenarioDtos.ScenarioRow;
import com.orvix.api.content.TicketDtos.PublicationRequest;
import com.orvix.api.content.TicketDtos.TicketDetail;
import com.orvix.api.content.TicketDtos.TicketOptions;
import com.orvix.api.content.TicketDtos.TicketRequest;
import com.orvix.api.content.TicketDtos.TicketRow;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

/**
 * The admin content editor API. ADMIN is required here and again, against the database, in the
 * services (AdminAccess). Every write is recorded in the admin audit log.
 */
@RestController
@RequestMapping("/api/v1/admin/content")
@PreAuthorize("hasRole('ADMIN')")
public class AdminContentController {

    private final AdminTicketService tickets;
    private final AdminScenarioService scenarios;
    private final AdminIncidentService incidents;
    private final AdminDecisionService decisions;
    private final AdminCompanyService companies;

    public AdminContentController(AdminTicketService tickets, AdminScenarioService scenarios, AdminIncidentService incidents,
                                  AdminDecisionService decisions, AdminCompanyService companies) {
        this.companies = companies;
        this.tickets = tickets;
        this.scenarios = scenarios;
        this.incidents = incidents;
        this.decisions = decisions;
    }

    @GetMapping("/tickets/options")
    public TicketOptions ticketOptions(@AuthenticationPrincipal String adminId) {
        return tickets.options(UUID.fromString(adminId));
    }

    @GetMapping("/tickets")
    public PageResponse<TicketRow> listTickets(@AuthenticationPrincipal String adminId,
                                               @RequestParam(required = false) String q,
                                               @RequestParam(required = false) UUID companyId,
                                               @RequestParam(required = false) String publication,
                                               @RequestParam(defaultValue = "0") int page,
                                               @RequestParam(defaultValue = "25") int size) {
        return tickets.list(UUID.fromString(adminId), q, companyId, publication, page, size);
    }

    @GetMapping("/tickets/{ticketId}")
    public TicketDetail getTicket(@AuthenticationPrincipal String adminId, @PathVariable UUID ticketId) {
        return tickets.get(UUID.fromString(adminId), ticketId);
    }

    @PostMapping("/tickets")
    @ResponseStatus(HttpStatus.CREATED)
    public TicketDetail createTicket(@AuthenticationPrincipal String adminId, @RequestBody TicketRequest request) {
        return tickets.create(UUID.fromString(adminId), request);
    }

    @PutMapping("/tickets/{ticketId}")
    public TicketDetail updateTicket(@AuthenticationPrincipal String adminId, @PathVariable UUID ticketId,
                                     @RequestBody TicketRequest request) {
        return tickets.update(UUID.fromString(adminId), ticketId, request);
    }

    @PostMapping("/tickets/{ticketId}/publication")
    public TicketDetail setTicketPublication(@AuthenticationPrincipal String adminId, @PathVariable UUID ticketId,
                                             @RequestBody PublicationRequest request) {
        return tickets.setPublication(UUID.fromString(adminId), ticketId, request == null ? null : request.publication());
    }

    // ── Scenarios ────────────────────────────────────────────────────────────

    @GetMapping("/scenarios")
    public PageResponse<ScenarioRow> listScenarios(@AuthenticationPrincipal String adminId,
                                                   @RequestParam(required = false) String q,
                                                   @RequestParam(required = false) String publication,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "25") int size) {
        return scenarios.list(UUID.fromString(adminId), q, publication, page, size);
    }

    @GetMapping("/scenarios/{scenarioId}")
    public ScenarioDetail getScenario(@AuthenticationPrincipal String adminId, @PathVariable UUID scenarioId) {
        return scenarios.get(UUID.fromString(adminId), scenarioId);
    }

    @PostMapping("/scenarios")
    @ResponseStatus(HttpStatus.CREATED)
    public ScenarioDetail createScenario(@AuthenticationPrincipal String adminId, @RequestBody ScenarioRequest request) {
        return scenarios.create(UUID.fromString(adminId), request);
    }

    @PutMapping("/scenarios/{scenarioId}")
    public ScenarioDetail updateScenario(@AuthenticationPrincipal String adminId, @PathVariable UUID scenarioId,
                                         @RequestBody ScenarioRequest request) {
        return scenarios.update(UUID.fromString(adminId), scenarioId, request);
    }

    @PostMapping("/scenarios/{scenarioId}/publication")
    public ScenarioDetail setScenarioPublication(@AuthenticationPrincipal String adminId, @PathVariable UUID scenarioId,
                                                 @RequestBody PublicationRequest request) {
        return scenarios.setPublication(UUID.fromString(adminId), scenarioId, request == null ? null : request.publication());
    }

    // ── Incidents ────────────────────────────────────────────────────────────

    @GetMapping("/incidents/options")
    public IncidentOptions incidentOptions(@AuthenticationPrincipal String adminId) {
        return incidents.options(UUID.fromString(adminId));
    }

    @GetMapping("/incidents")
    public PageResponse<IncidentRow> listIncidents(@AuthenticationPrincipal String adminId,
                                                   @RequestParam(required = false) String q,
                                                   @RequestParam(required = false) UUID companyId,
                                                   @RequestParam(required = false) String publication,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "25") int size) {
        return incidents.list(UUID.fromString(adminId), q, companyId, publication, page, size);
    }

    @GetMapping("/incidents/{incidentId}")
    public IncidentDetail getIncident(@AuthenticationPrincipal String adminId, @PathVariable UUID incidentId) {
        return incidents.get(UUID.fromString(adminId), incidentId);
    }

    @PostMapping("/incidents")
    @ResponseStatus(HttpStatus.CREATED)
    public IncidentDetail createIncident(@AuthenticationPrincipal String adminId, @RequestBody IncidentRequest request) {
        return incidents.create(UUID.fromString(adminId), request);
    }

    @PutMapping("/incidents/{incidentId}")
    public IncidentDetail updateIncident(@AuthenticationPrincipal String adminId, @PathVariable UUID incidentId,
                                         @RequestBody IncidentRequest request) {
        return incidents.update(UUID.fromString(adminId), incidentId, request);
    }

    @PostMapping("/incidents/{incidentId}/publication")
    public IncidentDetail setIncidentPublication(@AuthenticationPrincipal String adminId, @PathVariable UUID incidentId,
                                                 @RequestBody PublicationRequest request) {
        return incidents.setPublication(UUID.fromString(adminId), incidentId, request == null ? null : request.publication());
    }

    // ── Decisions ────────────────────────────────────────────────────────────

    @GetMapping("/decisions/options")
    public DecisionOptions decisionOptions(@AuthenticationPrincipal String adminId) {
        return decisions.options(UUID.fromString(adminId));
    }

    @GetMapping("/decisions")
    public PageResponse<DecisionRow> listDecisions(@AuthenticationPrincipal String adminId,
                                                   @RequestParam(required = false) String q,
                                                   @RequestParam(required = false) String publication,
                                                   @RequestParam(defaultValue = "0") int page,
                                                   @RequestParam(defaultValue = "25") int size) {
        return decisions.list(UUID.fromString(adminId), q, publication, page, size);
    }

    @GetMapping("/decisions/{decisionId}")
    public DecisionDetail getDecision(@AuthenticationPrincipal String adminId, @PathVariable UUID decisionId) {
        return decisions.get(UUID.fromString(adminId), decisionId);
    }

    @PostMapping("/decisions")
    @ResponseStatus(HttpStatus.CREATED)
    public DecisionDetail createDecision(@AuthenticationPrincipal String adminId, @RequestBody DecisionRequest request) {
        return decisions.create(UUID.fromString(adminId), request);
    }

    @PutMapping("/decisions/{decisionId}")
    public DecisionDetail updateDecision(@AuthenticationPrincipal String adminId, @PathVariable UUID decisionId,
                                         @RequestBody DecisionRequest request) {
        return decisions.update(UUID.fromString(adminId), decisionId, request);
    }

    @PostMapping("/decisions/{decisionId}/publication")
    public DecisionDetail setDecisionPublication(@AuthenticationPrincipal String adminId, @PathVariable UUID decisionId,
                                                 @RequestBody PublicationRequest request) {
        return decisions.setPublication(UUID.fromString(adminId), decisionId, request == null ? null : request.publication());
    }

    // ── Companies, teams, sprints, products, repositories ────────────────────

    @GetMapping("/companies/options")
    public CompanyOptions companyOptions(@AuthenticationPrincipal String adminId) {
        return companies.options(UUID.fromString(adminId));
    }

    @GetMapping("/companies")
    public PageResponse<CompanyRow> listCompanies(@AuthenticationPrincipal String adminId,
                                                  @RequestParam(required = false) String q,
                                                  @RequestParam(required = false) String publication,
                                                  @RequestParam(defaultValue = "0") int page,
                                                  @RequestParam(defaultValue = "25") int size) {
        return companies.list(UUID.fromString(adminId), q, publication, page, size);
    }

    @GetMapping("/companies/{companyId}")
    public CompanyDetail getCompany(@AuthenticationPrincipal String adminId, @PathVariable UUID companyId) {
        return companies.get(UUID.fromString(adminId), companyId);
    }

    @PostMapping("/companies")
    @ResponseStatus(HttpStatus.CREATED)
    public CompanyDetail createCompany(@AuthenticationPrincipal String adminId, @RequestBody CompanyRequest request) {
        return companies.create(UUID.fromString(adminId), request);
    }

    @PutMapping("/companies/{companyId}")
    public CompanyDetail updateCompany(@AuthenticationPrincipal String adminId, @PathVariable UUID companyId,
                                       @RequestBody CompanyRequest request) {
        return companies.update(UUID.fromString(adminId), companyId, request);
    }

    @PostMapping("/companies/{companyId}/publication")
    public CompanyDetail setCompanyPublication(@AuthenticationPrincipal String adminId, @PathVariable UUID companyId,
                                               @RequestBody PublicationRequest request) {
        return companies.setPublication(UUID.fromString(adminId), companyId, request == null ? null : request.publication());
    }

    @PostMapping("/companies/{companyId}/teams")
    public CompanyDetail addTeam(@AuthenticationPrincipal String adminId, @PathVariable UUID companyId, @RequestBody TeamRequest request) {
        return companies.addTeam(UUID.fromString(adminId), companyId, request);
    }

    @PutMapping("/teams/{teamId}")
    public CompanyDetail updateTeam(@AuthenticationPrincipal String adminId, @PathVariable UUID teamId, @RequestBody TeamRequest request) {
        return companies.updateTeam(UUID.fromString(adminId), teamId, request);
    }

    @DeleteMapping("/teams/{teamId}")
    public CompanyDetail deleteTeam(@AuthenticationPrincipal String adminId, @PathVariable UUID teamId) {
        return companies.deleteTeam(UUID.fromString(adminId), teamId);
    }

    @PostMapping("/teams/{teamId}/sprints")
    public CompanyDetail addSprint(@AuthenticationPrincipal String adminId, @PathVariable UUID teamId, @RequestBody SprintRequest request) {
        return companies.addSprint(UUID.fromString(adminId), teamId, request);
    }

    @PutMapping("/sprints/{sprintId}")
    public CompanyDetail updateSprint(@AuthenticationPrincipal String adminId, @PathVariable UUID sprintId, @RequestBody SprintRequest request) {
        return companies.updateSprint(UUID.fromString(adminId), sprintId, request);
    }

    @DeleteMapping("/sprints/{sprintId}")
    public CompanyDetail deleteSprint(@AuthenticationPrincipal String adminId, @PathVariable UUID sprintId) {
        return companies.deleteSprint(UUID.fromString(adminId), sprintId);
    }

    @PostMapping("/companies/{companyId}/products")
    public CompanyDetail addProduct(@AuthenticationPrincipal String adminId, @PathVariable UUID companyId, @RequestBody ProductRequest request) {
        return companies.addProduct(UUID.fromString(adminId), companyId, request);
    }

    @PutMapping("/products/{productId}")
    public CompanyDetail updateProduct(@AuthenticationPrincipal String adminId, @PathVariable UUID productId, @RequestBody ProductRequest request) {
        return companies.updateProduct(UUID.fromString(adminId), productId, request);
    }

    @DeleteMapping("/products/{productId}")
    public CompanyDetail deleteProduct(@AuthenticationPrincipal String adminId, @PathVariable UUID productId) {
        return companies.deleteProduct(UUID.fromString(adminId), productId);
    }

    @PostMapping("/products/{productId}/repositories")
    public CompanyDetail addRepository(@AuthenticationPrincipal String adminId, @PathVariable UUID productId,
                                       @RequestBody RepositoryRequest request) {
        return companies.addRepository(UUID.fromString(adminId), productId, request);
    }

    @PutMapping("/repositories/{repositoryId}")
    public CompanyDetail updateRepository(@AuthenticationPrincipal String adminId, @PathVariable UUID repositoryId,
                                          @RequestBody RepositoryRequest request) {
        return companies.updateRepository(UUID.fromString(adminId), repositoryId, request);
    }

    @DeleteMapping("/repositories/{repositoryId}")
    public CompanyDetail deleteRepository(@AuthenticationPrincipal String adminId, @PathVariable UUID repositoryId) {
        return companies.deleteRepository(UUID.fromString(adminId), repositoryId);
    }
}

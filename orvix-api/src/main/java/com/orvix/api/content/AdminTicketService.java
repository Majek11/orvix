package com.orvix.api.content;

import com.orvix.api.admin.AdminAccess;
import com.orvix.api.audit.service.AuditService;
import com.orvix.api.common.PageResponse;
import com.orvix.api.content.TicketDtos.*;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.product.entity.Product;
import com.orvix.api.simulation.product.repository.ProductRepository;
import com.orvix.api.simulation.repository.entity.Repository;
import com.orvix.api.simulation.repository.repository.RepositoryRepository;
import com.orvix.api.simulation.sprint.entity.Sprint;
import com.orvix.api.simulation.sprint.repository.SprintRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import com.orvix.api.simulation.work.entity.AcceptanceCriteria;
import com.orvix.api.simulation.work.entity.CompletionRequirement;
import com.orvix.api.simulation.work.entity.EngineeringNote;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.entity.WorkCategory;
import com.orvix.api.simulation.work.repository.AcceptanceCriteriaRepository;
import com.orvix.api.simulation.work.repository.CompletionRequirementRepository;
import com.orvix.api.simulation.work.repository.EngineeringNoteRepository;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import com.orvix.api.simulation.work.repository.WorkCategoryRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The admin editor for sprint tickets (work_assignments and their criteria, notes and completion
 * requirements).
 *
 * <p>Drafts may be incomplete; publishing checks that an engineer would get a whole ticket. Tickets
 * are never deleted: engineers' pull requests and reviews reference them, so they are archived.
 * Every change is written to the admin audit log.
 */
@Service
public class AdminTicketService {

    static final List<String> DIFFICULTIES = List.of("BEGINNER", "INTERMEDIATE", "ADVANCED");
    static final List<String> REQUIREMENT_TYPES = List.of("PULL_REQUEST", "TESTS_PASSING", "ARCHITECTURE_REVIEW", "DOCUMENTATION");

    private final AdminAccess access;
    private final AuditService auditService;
    private final WorkAssignmentRepository ticketRepository;
    private final AcceptanceCriteriaRepository criteriaRepository;
    private final EngineeringNoteRepository noteRepository;
    private final CompletionRequirementRepository requirementRepository;
    private final WorkCategoryRepository categoryRepository;
    private final SprintRepository sprintRepository;
    private final TeamRepository teamRepository;
    private final CompanyRepository companyRepository;
    private final RepositoryRepository repositoryRepository;
    private final ProductRepository productRepository;
    private final EngineerAssignmentRepository engineerAssignmentRepository;

    public AdminTicketService(AdminAccess access, AuditService auditService, WorkAssignmentRepository ticketRepository,
                              AcceptanceCriteriaRepository criteriaRepository, EngineeringNoteRepository noteRepository,
                              CompletionRequirementRepository requirementRepository, WorkCategoryRepository categoryRepository,
                              SprintRepository sprintRepository, TeamRepository teamRepository,
                              CompanyRepository companyRepository, RepositoryRepository repositoryRepository,
                              ProductRepository productRepository, EngineerAssignmentRepository engineerAssignmentRepository) {
        this.access = access;
        this.auditService = auditService;
        this.ticketRepository = ticketRepository;
        this.criteriaRepository = criteriaRepository;
        this.noteRepository = noteRepository;
        this.requirementRepository = requirementRepository;
        this.categoryRepository = categoryRepository;
        this.sprintRepository = sprintRepository;
        this.teamRepository = teamRepository;
        this.companyRepository = companyRepository;
        this.repositoryRepository = repositoryRepository;
        this.productRepository = productRepository;
        this.engineerAssignmentRepository = engineerAssignmentRepository;
    }

    /** Everything the editor's pickers need: companies with their teams, sprints and repositories. */
    @Transactional(readOnly = true)
    public TicketOptions options(UUID adminId) {
        access.requireAdmin(adminId);
        Map<UUID, List<Team>> teamsByCompany = teamRepository.findAll().stream()
                .sorted(Comparator.comparing(Team::getName))
                .collect(Collectors.groupingBy(Team::getCompanyId));
        Map<UUID, List<Sprint>> sprintsByTeam = sprintRepository.findAll().stream()
                .sorted(Comparator.comparing(Sprint::getTitle))
                .collect(Collectors.groupingBy(Sprint::getTeamId));
        Map<UUID, Product> products = productRepository.findAll().stream()
                .collect(Collectors.toMap(Product::getId, Function.identity()));

        List<CompanyOption> companies = companyRepository.findAll().stream()
                .sorted(Comparator.comparing(Company::getName))
                .map(c -> new CompanyOption(c.getId(), c.getName(),
                        teamsByCompany.getOrDefault(c.getId(), List.of()).stream()
                                .map(t -> new TeamOption(t.getId(), t.getName(),
                                        sprintsByTeam.getOrDefault(t.getId(), List.of()).stream()
                                                .map(s -> new Option(s.getId(), s.getTitle())).toList()))
                                .toList(),
                        repositoryRepository.findByCompanyId(c.getId()).stream()
                                .sorted(Comparator.comparing(Repository::getName))
                                .map(r -> new RepositoryOption(r.getId(), r.getName(), r.getLanguage(), r.getFramework(),
                                        products.containsKey(r.getProductId()) ? products.get(r.getProductId()).getName() : null))
                                .toList()))
                .toList();
        List<Option> categories = categoryRepository.findAll().stream()
                .sorted(Comparator.comparing(WorkCategory::getDisplayName))
                .map(c -> new Option(c.getId(), c.getDisplayName()))
                .toList();
        return new TicketOptions(companies, categories, DIFFICULTIES, REQUIREMENT_TYPES);
    }

    /** Tickets in hand-out order (company, then sequence). The catalogue is small, so it is paged in memory. */
    @Transactional(readOnly = true)
    public PageResponse<TicketRow> list(UUID adminId, String q, UUID companyId, String publication, int page, int size) {
        access.requireAdmin(adminId);
        Map<UUID, Sprint> sprints = byId(sprintRepository.findAll(), Sprint::getId);
        Map<UUID, Team> teams = byId(teamRepository.findAll(), Team::getId);
        Map<UUID, Company> companies = byId(companyRepository.findAll(), Company::getId);
        Map<UUID, WorkCategory> categories = byId(categoryRepository.findAll(), WorkCategory::getId);
        String needle = q == null || q.isBlank() ? null : q.trim().toLowerCase();
        Publication only = publication == null || publication.isBlank() ? null : Publication.parse(publication);

        List<TicketRow> rows = new ArrayList<>();
        for (WorkAssignment t : ticketRepository.findAll()) {
            Sprint sprint = sprints.get(t.getSprintId());
            Team team = sprint == null ? null : teams.get(sprint.getTeamId());
            Company company = team == null ? null : companies.get(team.getCompanyId());
            if (companyId != null && (company == null || !companyId.equals(company.getId()))) continue;
            if (only != null && !only.name().equals(t.getPublication())) continue;
            if (needle != null && (t.getTitle() == null || !t.getTitle().toLowerCase().contains(needle))) continue;
            WorkCategory category = categories.get(t.getCategoryId());
            rows.add(new TicketRow(t.getId(), t.getTitle(), company == null ? null : company.getName(),
                    team == null ? null : team.getName(), sprint == null ? null : sprint.getTitle(),
                    category == null ? null : category.getDisplayName(), t.getDifficulty(), seq(t), t.getPublication(),
                    engineerAssignmentRepository.countByWorkAssignmentId(t.getId()),
                    t.getUpdatedAt() != null ? t.getUpdatedAt() : t.getCreatedAt()));
        }
        rows.sort(Comparator.comparing((TicketRow r) -> Objects.toString(r.companyName(), ""))
                .thenComparingInt(TicketRow::sequence)
                .thenComparing(r -> Objects.toString(r.title(), "")));

        int p = PageResponse.page(page);
        int s = PageResponse.size(size);
        int from = Math.min(p * s, rows.size());
        int to = Math.min(from + s, rows.size());
        int totalPages = (rows.size() + s - 1) / s;
        return new PageResponse<>(rows.subList(from, to), p, s, rows.size(), totalPages);
    }

    @Transactional(readOnly = true)
    public TicketDetail get(UUID adminId, UUID ticketId) {
        access.requireAdmin(adminId);
        return detail(find(ticketId));
    }

    @Transactional
    public TicketDetail create(UUID adminId, TicketRequest request) {
        access.requireAdmin(adminId);
        WorkAssignment ticket = WorkAssignment.draft();
        apply(ticket, request);
        auditService.logAdminAction(adminId, "Ticket Created", "TICKET", ticket.getId(), ticket.getTitle());
        return detail(ticket);
    }

    @Transactional
    public TicketDetail update(UUID adminId, UUID ticketId, TicketRequest request) {
        access.requireAdmin(adminId);
        WorkAssignment ticket = find(ticketId);
        apply(ticket, request);
        if (Publication.PUBLISHED.name().equals(ticket.getPublication())) {
            requireComplete(ticket); // a live ticket must stay whole
        }
        auditService.logAdminAction(adminId, "Ticket Edited", "TICKET", ticket.getId(),
                ticket.getTitle() + (Publication.PUBLISHED.name().equals(ticket.getPublication()) ? " (live)" : ""));
        return detail(ticket);
    }

    @Transactional
    public TicketDetail setPublication(UUID adminId, UUID ticketId, String value) {
        access.requireAdmin(adminId);
        WorkAssignment ticket = find(ticketId);
        Publication target = Publication.parse(value);
        String before = ticket.getPublication();
        if (target == Publication.PUBLISHED) {
            requireComplete(ticket);
        }
        ticket.setPublication(target.name());
        ticketRepository.save(ticket);
        auditService.logAdminAction(adminId, "Ticket " + humanEvent(target), "TICKET", ticket.getId(),
                ticket.getTitle() + ": " + before + " -> " + target.name());
        return detail(ticket);
    }

    // ── internals ────────────────────────────────────────────────────────────

    private void apply(WorkAssignment ticket, TicketRequest r) {
        if (r == null) throw bad("Fill in the ticket.");
        String title = trimmed(r.title());
        if (title.isEmpty()) throw bad("Give the ticket a title.");
        if (title.length() > 255) throw bad("Keep the title under 255 characters.");
        if (r.sprintId() == null) throw bad("Choose the sprint this ticket belongs to.");
        if (r.repositoryId() == null) throw bad("Choose the repository the engineer works in.");
        if (r.categoryId() == null) throw bad("Choose the kind of work.");

        Sprint sprint = sprintRepository.findById(r.sprintId()).orElseThrow(() -> bad("That sprint no longer exists."));
        Team team = teamRepository.findById(sprint.getTeamId()).orElseThrow(() -> bad("That sprint's team no longer exists."));
        Repository repo = repositoryRepository.findById(r.repositoryId()).orElseThrow(() -> bad("That repository no longer exists."));
        Product product = productRepository.findById(repo.getProductId()).orElse(null);
        if (product == null || !team.getCompanyId().equals(product.getCompanyId())) {
            throw bad("The repository must belong to the same company as the sprint.");
        }
        categoryRepository.findById(r.categoryId()).orElseThrow(() -> bad("That kind of work no longer exists."));

        int minutes = r.estimatedMinutes() == null ? 60 : r.estimatedMinutes();
        if (minutes < 5 || minutes > 2400) throw bad("Estimate between 5 minutes and 40 hours.");
        String difficulty = r.difficulty() == null ? "INTERMEDIATE" : r.difficulty().trim().toUpperCase();
        if (!DIFFICULTIES.contains(difficulty)) throw bad("Choose Beginner, Intermediate or Advanced.");

        int sequence = r.sequence() != null ? r.sequence() : nextSequence(team.getCompanyId());

        List<String> criteria = clean(r.acceptanceCriteria());
        List<Note> notes = r.notes() == null ? List.of() : r.notes().stream()
                .filter(n -> n != null && !trimmed(n.content()).isEmpty())
                .map(n -> new Note(trimmed(n.authorRole()).isEmpty() ? null : trimmed(n.authorRole()), trimmed(n.content())))
                .toList();
        List<Requirement> requirements = r.completionRequirements() == null ? List.of() : r.completionRequirements().stream()
                .filter(q -> q != null && !trimmed(q.description()).isEmpty())
                .map(q -> {
                    String type = q.requirementType() == null ? "PULL_REQUEST" : q.requirementType().trim().toUpperCase();
                    if (!REQUIREMENT_TYPES.contains(type)) throw bad("Unknown completion requirement type: " + q.requirementType());
                    return new Requirement(type, trimmed(q.description()));
                })
                .toList();

        ticket.edit(r.categoryId(), r.sprintId(), r.repositoryId(), title, trimmed(r.description()),
                trimmed(r.businessContext()), trimmed(r.engineeringContext()), trimmed(r.requirements()),
                minutes, difficulty, sequence);
        ticketRepository.saveAndFlush(ticket);

        // Children are replaced wholesale; nothing outside the ticket references them.
        criteriaRepository.deleteByWorkAssignmentId(ticket.getId());
        noteRepository.deleteByWorkAssignmentId(ticket.getId());
        requirementRepository.deleteByWorkAssignmentId(ticket.getId());
        criteriaRepository.flush();
        noteRepository.flush();
        requirementRepository.flush();
        for (int i = 0; i < criteria.size(); i++) {
            criteriaRepository.save(new AcceptanceCriteria(ticket.getId(), criteria.get(i), "MANUAL", i + 1));
        }
        for (int i = 0; i < notes.size(); i++) {
            noteRepository.save(new EngineeringNote(ticket.getId(), notes.get(i).content(), notes.get(i).authorRole(), i + 1));
        }
        for (Requirement q : requirements) {
            requirementRepository.save(new CompletionRequirement(ticket.getId(), q.requirementType(), q.description()));
        }
    }

    /** What an engineer needs to work the ticket; checked before it can be (or stay) published. */
    private void requireComplete(WorkAssignment t) {
        List<String> missing = new ArrayList<>();
        if (blank(t.getDescription())) missing.add("a summary");
        if (blank(t.getBusinessContext())) missing.add("the business context");
        if (blank(t.getEngineeringContext())) missing.add("the engineering context");
        if (blank(t.getRequirements())) missing.add("the requirements");
        if (criteriaRepository.findByWorkAssignmentIdOrderBySortOrderAsc(t.getId()).isEmpty()) missing.add("at least one acceptance criterion");
        if (requirementRepository.findByWorkAssignmentId(t.getId()).isEmpty()) missing.add("at least one completion requirement");
        if (!missing.isEmpty()) {
            throw bad("Before publishing, add " + String.join(", ", missing) + ".");
        }
    }

    private TicketDetail detail(WorkAssignment t) {
        Sprint sprint = sprintRepository.findById(t.getSprintId()).orElse(null);
        Team team = sprint == null ? null : teamRepository.findById(sprint.getTeamId()).orElse(null);
        return new TicketDetail(t.getId(), team == null ? null : team.getCompanyId(), team == null ? null : team.getId(),
                t.getSprintId(), t.getRepositoryId(), t.getCategoryId(), t.getTitle(), t.getDescription(),
                t.getBusinessContext(), t.getEngineeringContext(), t.getRequirements(),
                t.getEstimatedMinutes() == null ? 60 : t.getEstimatedMinutes(), t.getDifficulty(), seq(t),
                t.getPublication(), engineerAssignmentRepository.countByWorkAssignmentId(t.getId()),
                criteriaRepository.findByWorkAssignmentIdOrderBySortOrderAsc(t.getId()).stream()
                        .map(AcceptanceCriteria::getDescription).toList(),
                noteRepository.findByWorkAssignmentIdOrderBySortOrderAsc(t.getId()).stream()
                        .map(n -> new Note(n.getAuthorRole(), n.getContent())).toList(),
                requirementRepository.findByWorkAssignmentId(t.getId()).stream()
                        .map(q -> new Requirement(q.getRequirementType(), q.getDescription())).toList());
    }

    private int nextSequence(UUID companyId) {
        Map<UUID, Sprint> sprints = byId(sprintRepository.findAll(), Sprint::getId);
        Map<UUID, Team> teams = byId(teamRepository.findAll(), Team::getId);
        return ticketRepository.findAll().stream()
                .filter(t -> {
                    Sprint s = sprints.get(t.getSprintId());
                    Team tm = s == null ? null : teams.get(s.getTeamId());
                    return tm != null && companyId.equals(tm.getCompanyId());
                })
                .mapToInt(AdminTicketService::seq)
                .max().orElse(0) + 10;
    }

    private WorkAssignment find(UUID id) {
        return ticketRepository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ticket not found."));
    }

    private static String humanEvent(Publication p) {
        return switch (p) {
            case DRAFT -> "Unpublished";
            case PUBLISHED -> "Published";
            case ARCHIVED -> "Archived";
        };
    }

    private static int seq(WorkAssignment t) {
        return t.getSequence() == null ? 0 : t.getSequence();
    }

    private static List<String> clean(List<String> items) {
        return items == null ? List.of() : items.stream().map(AdminTicketService::trimmed).filter(s -> !s.isEmpty()).toList();
    }

    private static <T> Map<UUID, T> byId(List<T> items, Function<T, UUID> id) {
        return items.stream().collect(Collectors.toMap(id, Function.identity()));
    }

    private static String trimmed(String s) {
        return s == null ? "" : s.trim();
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}

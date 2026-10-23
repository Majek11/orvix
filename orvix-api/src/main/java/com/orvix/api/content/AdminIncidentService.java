package com.orvix.api.content;

import com.orvix.api.admin.AdminAccess;
import com.orvix.api.audit.service.AuditService;
import com.orvix.api.common.PageResponse;
import com.orvix.api.content.IncidentDtos.*;
import com.orvix.api.incident.entity.EvidenceType;
import com.orvix.api.incident.entity.IncidentScenario;
import com.orvix.api.incident.entity.IncidentScenarioEvidence;
import com.orvix.api.incident.entity.IncidentSeverity;
import com.orvix.api.incident.entity.IncidentType;
import com.orvix.api.incident.repository.IncidentRepository;
import com.orvix.api.incident.repository.IncidentScenarioEvidenceRepository;
import com.orvix.api.incident.repository.IncidentScenarioRepository;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.product.entity.Product;
import com.orvix.api.simulation.product.repository.ProductRepository;
import com.orvix.api.simulation.sprint.entity.Sprint;
import com.orvix.api.simulation.sprint.repository.SprintRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The admin editor for production incidents (incident_scenarios and their evidence).
 *
 * <p>The root cause and mitigation are never shown to engineers: the AI mentor coaches towards
 * them and reviewers compare against them. The incident page shows one tab per kind of evidence, so
 * each kind appears at most once. Drafts may be incomplete; publishing checks that an engineer
 * could actually investigate. Incidents are archived, never deleted (engineers' investigations
 * cascade from them). Every change is audited.
 */
@Service
public class AdminIncidentService {

    private final AdminAccess access;
    private final AuditService auditService;
    private final IncidentScenarioRepository scenarioRepository;
    private final IncidentScenarioEvidenceRepository evidenceRepository;
    private final IncidentRepository incidentRepository;
    private final CompanyRepository companyRepository;
    private final ProductRepository productRepository;
    private final WorkAssignmentRepository ticketRepository;
    private final SprintRepository sprintRepository;
    private final TeamRepository teamRepository;

    public AdminIncidentService(AdminAccess access, AuditService auditService, IncidentScenarioRepository scenarioRepository,
                                IncidentScenarioEvidenceRepository evidenceRepository, IncidentRepository incidentRepository,
                                CompanyRepository companyRepository, ProductRepository productRepository,
                                WorkAssignmentRepository ticketRepository, SprintRepository sprintRepository,
                                TeamRepository teamRepository) {
        this.access = access;
        this.auditService = auditService;
        this.scenarioRepository = scenarioRepository;
        this.evidenceRepository = evidenceRepository;
        this.incidentRepository = incidentRepository;
        this.companyRepository = companyRepository;
        this.productRepository = productRepository;
        this.ticketRepository = ticketRepository;
        this.sprintRepository = sprintRepository;
        this.teamRepository = teamRepository;
    }

    @Transactional(readOnly = true)
    public IncidentOptions options(UUID adminId) {
        access.requireAdmin(adminId);
        Map<UUID, UUID> companyOfTicket = companyOfTickets();
        List<WorkAssignment> tickets = ticketRepository.findAll();
        List<CompanyOption> companies = companyRepository.findAll().stream()
                .sorted(Comparator.comparing(Company::getName))
                .map(c -> new CompanyOption(c.getId(), c.getName(),
                        productRepository.findByCompanyId(c.getId()).stream()
                                .sorted(Comparator.comparing(Product::getName))
                                .map(p -> new Option(p.getId(), p.getName())).toList(),
                        tickets.stream()
                                .filter(t -> c.getId().equals(companyOfTicket.get(t.getId())))
                                .filter(t -> !"ARCHIVED".equals(t.getPublication()))
                                .sorted(Comparator.comparing(WorkAssignment::getTitle))
                                .map(t -> new Option(t.getId(), t.getTitle())).toList()))
                .toList();
        return new IncidentOptions(companies, names(IncidentType.values()), names(IncidentSeverity.values()), names(EvidenceType.values()));
    }

    @Transactional(readOnly = true)
    public PageResponse<IncidentRow> list(UUID adminId, String q, UUID companyId, String publication, int page, int size) {
        access.requireAdmin(adminId);
        Map<UUID, Company> companies = companyRepository.findAll().stream().collect(Collectors.toMap(Company::getId, Function.identity()));
        String needle = q == null || q.isBlank() ? null : q.trim().toLowerCase();
        Publication only = publication == null || publication.isBlank() ? null : Publication.parse(publication);
        List<IncidentRow> rows = scenarioRepository.findAll().stream()
                .filter(s -> companyId == null || companyId.equals(s.getCompanyId()))
                .filter(s -> only == null || only.name().equals(s.getPublication()))
                .filter(s -> needle == null || (s.getTitle() != null && s.getTitle().toLowerCase().contains(needle)))
                .map(s -> new IncidentRow(s.getId(), s.getTitle(),
                        companies.containsKey(s.getCompanyId()) ? companies.get(s.getCompanyId()).getName() : null,
                        s.getIncidentType() == null ? null : s.getIncidentType().name(),
                        s.getSeverity() == null ? null : s.getSeverity().name(), s.getPublication(),
                        incidentRepository.countByScenarioId(s.getId()),
                        s.getUpdatedAt() != null ? s.getUpdatedAt() : s.getCreatedAt()))
                .sorted(Comparator.comparing((IncidentRow r) -> Objects.toString(r.companyName(), ""))
                        .thenComparing(r -> Objects.toString(r.severity(), ""))
                        .thenComparing(r -> Objects.toString(r.title(), "")))
                .toList();
        int p = PageResponse.page(page);
        int s = PageResponse.size(size);
        int from = Math.min(p * s, rows.size());
        int to = Math.min(from + s, rows.size());
        return new PageResponse<>(rows.subList(from, to), p, s, rows.size(), (rows.size() + s - 1) / s);
    }

    @Transactional(readOnly = true)
    public IncidentDetail get(UUID adminId, UUID id) {
        access.requireAdmin(adminId);
        return detail(find(id));
    }

    @Transactional
    public IncidentDetail create(UUID adminId, IncidentRequest request) {
        access.requireAdmin(adminId);
        IncidentScenario s = new IncidentScenario();
        s.setId(UUID.randomUUID());
        s.setCreatedAt(OffsetDateTime.now());
        s.setPublication(Publication.DRAFT.name());
        apply(s, request);
        auditService.logAdminAction(adminId, "Incident Created", "INCIDENT", s.getId(), s.getTitle());
        return detail(s);
    }

    @Transactional
    public IncidentDetail update(UUID adminId, UUID id, IncidentRequest request) {
        access.requireAdmin(adminId);
        IncidentScenario s = find(id);
        apply(s, request);
        boolean live = Publication.PUBLISHED.name().equals(s.getPublication());
        if (live) requireComplete(s);
        auditService.logAdminAction(adminId, "Incident Edited", "INCIDENT", s.getId(), s.getTitle() + (live ? " (live)" : ""));
        return detail(s);
    }

    @Transactional
    public IncidentDetail setPublication(UUID adminId, UUID id, String value) {
        access.requireAdmin(adminId);
        IncidentScenario s = find(id);
        Publication target = Publication.parse(value);
        String before = s.getPublication();
        if (target == Publication.PUBLISHED) requireComplete(s);
        s.setPublication(target.name());
        s.setUpdatedAt(OffsetDateTime.now());
        scenarioRepository.save(s);
        auditService.logAdminAction(adminId, "Incident " + (target == Publication.PUBLISHED ? "Published"
                        : target == Publication.ARCHIVED ? "Archived" : "Unpublished"),
                "INCIDENT", s.getId(), s.getTitle() + ": " + before + " -> " + target.name());
        return detail(s);
    }

    // ── internals ────────────────────────────────────────────────────────────

    private void apply(IncidentScenario s, IncidentRequest r) {
        if (r == null) throw bad("Fill in the incident.");
        String title = trimmed(r.title());
        if (title.isEmpty()) throw bad("Give the incident a title.");
        if (title.length() > 255) throw bad("Keep the title under 255 characters.");
        if (r.companyId() == null) throw bad("Choose the company where it happens.");
        companyRepository.findById(r.companyId()).orElseThrow(() -> bad("That company no longer exists."));
        if (r.productId() != null) {
            Product product = productRepository.findById(r.productId()).orElseThrow(() -> bad("That product no longer exists."));
            if (!r.companyId().equals(product.getCompanyId())) throw bad("The product must belong to the same company.");
        }
        if (r.permanentFixTicketId() != null) {
            if (!r.companyId().equals(companyOfTickets().get(r.permanentFixTicketId()))) {
                throw bad("The follow-up ticket must belong to the same company.");
            }
        }
        IncidentType type = parse(IncidentType.class, r.incidentType(), "Choose the kind of incident.");
        IncidentSeverity severity = parse(IncidentSeverity.class, r.severity(), "Choose a severity.");

        List<Evidence> evidence = r.evidence() == null ? List.of() : r.evidence().stream()
                .filter(e -> e != null && !(trimmed(e.title()).isEmpty() && trimmed(e.content()).isEmpty()))
                .toList();
        Set<EvidenceType> seen = EnumSet.noneOf(EvidenceType.class);
        List<IncidentScenarioEvidence> rows = new ArrayList<>();
        for (int i = 0; i < evidence.size(); i++) {
            Evidence e = evidence.get(i);
            EvidenceType et = parse(EvidenceType.class, e.evidenceType(), "Choose what kind of evidence each item is.");
            if (!seen.add(et)) {
                throw bad("Each kind of evidence can appear once (engineers see one tab per kind): " + humanise(et.name()) + " is listed twice.");
            }
            if (trimmed(e.title()).isEmpty()) throw bad("Give the " + humanise(et.name()) + " evidence a title.");
            if (trimmed(e.title()).length() > 255) throw bad("Keep evidence titles under 255 characters.");
            if (blank(e.content())) throw bad("Add the content of the " + humanise(et.name()) + " evidence.");
            IncidentScenarioEvidence row = new IncidentScenarioEvidence();
            row.setId(UUID.randomUUID());
            row.setScenarioId(s.getId());
            row.setEvidenceType(et);
            row.setTitle(trimmed(e.title()));
            row.setContent(e.content().stripTrailing());
            row.setSortOrder(i + 1);
            rows.add(row);
        }

        s.setCompanyId(r.companyId());
        s.setProductId(r.productId());
        s.setTitle(title);
        s.setIncidentType(type);
        s.setSeverity(severity);
        s.setSymptoms(strip(r.symptoms()));
        s.setImpact(strip(r.impact()));
        s.setExpectedRootCause(strip(r.expectedRootCause()));
        s.setValidMitigation(strip(r.validMitigation()));
        s.setLearningObjectives(blank(r.learningObjectives()) ? null : r.learningObjectives().strip());
        s.setPermanentFixAssignmentId(r.permanentFixTicketId());
        s.setUpdatedAt(OffsetDateTime.now());
        scenarioRepository.saveAndFlush(s);

        // Evidence is replaced wholesale; nothing references individual rows.
        evidenceRepository.deleteByScenarioId(s.getId());
        evidenceRepository.flush();
        evidenceRepository.saveAll(rows);
    }

    /** What an engineer needs to investigate (and a reviewer to judge); checked to publish or stay published. */
    private void requireComplete(IncidentScenario s) {
        List<String> missing = new ArrayList<>();
        if (blank(s.getSymptoms())) missing.add("the symptoms");
        if (blank(s.getImpact())) missing.add("the customer impact");
        if (blank(s.getExpectedRootCause())) missing.add("the actual root cause");
        if (blank(s.getValidMitigation())) missing.add("a valid mitigation");
        if (evidenceRepository.findByScenarioIdOrderBySortOrderAsc(s.getId()).isEmpty()) missing.add("at least one piece of evidence");
        if (!missing.isEmpty()) throw bad("Before publishing, add " + String.join(", ", missing) + ".");
    }

    private IncidentDetail detail(IncidentScenario s) {
        return new IncidentDetail(s.getId(), s.getCompanyId(), s.getProductId(), s.getTitle(),
                s.getIncidentType() == null ? null : s.getIncidentType().name(),
                s.getSeverity() == null ? null : s.getSeverity().name(),
                s.getSymptoms(), s.getImpact(), s.getExpectedRootCause(), s.getValidMitigation(), s.getLearningObjectives(),
                s.getPermanentFixAssignmentId(), s.getPublication(), incidentRepository.countByScenarioId(s.getId()),
                evidenceRepository.findByScenarioIdOrderBySortOrderAsc(s.getId()).stream()
                        .map(e -> new Evidence(e.getEvidenceType().name(), e.getTitle(), e.getContent())).toList());
    }

    /** ticket id -> company id, via sprint and team. */
    private Map<UUID, UUID> companyOfTickets() {
        Map<UUID, Sprint> sprints = sprintRepository.findAll().stream().collect(Collectors.toMap(Sprint::getId, Function.identity()));
        Map<UUID, Team> teams = teamRepository.findAll().stream().collect(Collectors.toMap(Team::getId, Function.identity()));
        Map<UUID, UUID> result = new HashMap<>();
        for (WorkAssignment t : ticketRepository.findAll()) {
            Sprint sp = sprints.get(t.getSprintId());
            Team tm = sp == null ? null : teams.get(sp.getTeamId());
            if (tm != null) result.put(t.getId(), tm.getCompanyId());
        }
        return result;
    }

    private IncidentScenario find(UUID id) {
        return scenarioRepository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Incident not found."));
    }

    private static <E extends Enum<E>> E parse(Class<E> type, String value, String message) {
        if (value == null || value.isBlank()) throw bad(message);
        try {
            return Enum.valueOf(type, value.trim().toUpperCase());
        } catch (IllegalArgumentException e) {
            throw bad(message);
        }
    }

    private static List<String> names(Enum<?>[] values) {
        return Arrays.stream(values).map(Enum::name).toList();
    }

    private static String humanise(String name) {
        String s = name.replace('_', ' ').toLowerCase();
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }

    private static String strip(String s) {
        return s == null ? "" : s.strip();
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

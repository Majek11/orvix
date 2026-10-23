package com.orvix.api.content;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.admin.AdminAccess;
import com.orvix.api.audit.service.AuditService;
import com.orvix.api.common.PageResponse;
import com.orvix.api.content.DecisionDtos.*;
import com.orvix.api.decision.entity.DecisionScenario;
import com.orvix.api.decision.repository.ArchitectureDecisionRepository;
import com.orvix.api.decision.repository.DecisionScenarioRepository;
import com.orvix.api.simulation.company.entity.Company;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * The admin editor for architecture decision scenarios (decision_scenarios).
 *
 * <p>A scenario without a company is global: every engineer sees it. Suggested options are stored
 * as the JSON array the engineer page reads ([{id, label, summary}]); affected systems and skills
 * are comma-separated text, as seeded. Drafts may be incomplete; publishing checks the brief.
 * Scenarios are archived, never deleted (engineers' ADRs cascade from them). Every change is audited.
 */
@Service
public class AdminDecisionService {

    static final List<String> CATEGORIES = List.of("ARCHITECTURE", "TRADE_OFF", "RELIABILITY", "SECURITY", "LEADERSHIP");
    static final List<String> DIFFICULTIES = List.of("JUNIOR", "INTERMEDIATE", "SENIOR", "PRINCIPAL");

    private final AdminAccess access;
    private final AuditService auditService;
    private final DecisionScenarioRepository scenarioRepository;
    private final ArchitectureDecisionRepository decisionRepository;
    private final CompanyRepository companyRepository;
    private final ObjectMapper objectMapper;

    public AdminDecisionService(AdminAccess access, AuditService auditService, DecisionScenarioRepository scenarioRepository,
                                ArchitectureDecisionRepository decisionRepository, CompanyRepository companyRepository,
                                ObjectMapper objectMapper) {
        this.access = access;
        this.auditService = auditService;
        this.scenarioRepository = scenarioRepository;
        this.decisionRepository = decisionRepository;
        this.companyRepository = companyRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public DecisionOptions options(UUID adminId) {
        access.requireAdmin(adminId);
        List<Option> companies = companyRepository.findAll().stream()
                .sorted(Comparator.comparing(Company::getName))
                .map(c -> new Option(c.getId(), c.getName()))
                .toList();
        return new DecisionOptions(companies, CATEGORIES, DIFFICULTIES);
    }

    @Transactional(readOnly = true)
    public PageResponse<DecisionRow> list(UUID adminId, String q, String publication, int page, int size) {
        access.requireAdmin(adminId);
        Map<UUID, Company> companies = companyRepository.findAll().stream().collect(Collectors.toMap(Company::getId, Function.identity()));
        String needle = q == null || q.isBlank() ? null : q.trim().toLowerCase();
        Publication only = publication == null || publication.isBlank() ? null : Publication.parse(publication);
        List<DecisionRow> rows = scenarioRepository.findAll().stream()
                .filter(s -> only == null || only.name().equals(s.getPublication()))
                .filter(s -> needle == null || (s.getTitle() != null && s.getTitle().toLowerCase().contains(needle)))
                .sorted(Comparator.comparing(DecisionScenario::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .map(s -> new DecisionRow(s.getId(), s.getTitle(),
                        s.getCompanyId() != null && companies.containsKey(s.getCompanyId()) ? companies.get(s.getCompanyId()).getName() : null,
                        s.getCategory(), s.getDifficulty(), s.getPublication(), decisionRepository.countByScenarioId(s.getId()),
                        s.getUpdatedAt() != null ? s.getUpdatedAt() : s.getCreatedAt()))
                .toList();
        int p = PageResponse.page(page);
        int sz = PageResponse.size(size);
        int from = Math.min(p * sz, rows.size());
        int to = Math.min(from + sz, rows.size());
        return new PageResponse<>(rows.subList(from, to), p, sz, rows.size(), (rows.size() + sz - 1) / sz);
    }

    @Transactional(readOnly = true)
    public DecisionDetail get(UUID adminId, UUID id) {
        access.requireAdmin(adminId);
        return detail(find(id));
    }

    @Transactional
    public DecisionDetail create(UUID adminId, DecisionRequest request) {
        access.requireAdmin(adminId);
        DecisionScenario s = new DecisionScenario();
        s.setId(UUID.randomUUID());
        s.setCreatedAt(OffsetDateTime.now());
        s.setPublication(Publication.DRAFT.name());
        apply(s, request);
        auditService.logAdminAction(adminId, "Decision Created", "DECISION", s.getId(), s.getTitle());
        return detail(s);
    }

    @Transactional
    public DecisionDetail update(UUID adminId, UUID id, DecisionRequest request) {
        access.requireAdmin(adminId);
        DecisionScenario s = find(id);
        apply(s, request);
        boolean live = Publication.PUBLISHED.name().equals(s.getPublication());
        if (live) requireComplete(s);
        auditService.logAdminAction(adminId, "Decision Edited", "DECISION", s.getId(), s.getTitle() + (live ? " (live)" : ""));
        return detail(s);
    }

    @Transactional
    public DecisionDetail setPublication(UUID adminId, UUID id, String value) {
        access.requireAdmin(adminId);
        DecisionScenario s = find(id);
        Publication target = Publication.parse(value);
        String before = s.getPublication();
        if (target == Publication.PUBLISHED) requireComplete(s);
        s.setPublication(target.name());
        s.setUpdatedAt(OffsetDateTime.now());
        scenarioRepository.save(s);
        auditService.logAdminAction(adminId, "Decision " + (target == Publication.PUBLISHED ? "Published"
                        : target == Publication.ARCHIVED ? "Archived" : "Unpublished"),
                "DECISION", s.getId(), s.getTitle() + ": " + before + " -> " + target.name());
        return detail(s);
    }

    // ── internals ────────────────────────────────────────────────────────────

    private void apply(DecisionScenario s, DecisionRequest r) {
        if (r == null) throw bad("Fill in the decision scenario.");
        String title = trimmed(r.title());
        if (title.isEmpty()) throw bad("Give the scenario a title.");
        if (title.length() > 255) throw bad("Keep the title under 255 characters.");
        if (r.companyId() != null) {
            companyRepository.findById(r.companyId()).orElseThrow(() -> bad("That company no longer exists."));
        }
        String category = upper(r.category());
        if (!CATEGORIES.contains(category)) throw bad("Choose a category.");
        String difficulty = upper(r.difficulty());
        if (!DIFFICULTIES.contains(difficulty)) throw bad("Choose a level: Junior, Intermediate, Senior or Principal.");
        String industry = upper(r.industry()).replaceAll("[^A-Z0-9]+", "_").replaceAll("^_|_$", "");
        if (industry.length() > 80) throw bad("Keep the industry under 80 characters.");

        s.setCompanyId(r.companyId());
        s.setTitle(title);
        s.setCategory(category);
        s.setDifficulty(difficulty);
        s.setIndustry(industry.isEmpty() ? null : industry);
        s.setBusinessContext(strip(r.businessContext()));
        s.setEngineeringContext(strip(r.engineeringContext()));
        s.setProblem(strip(r.problem()));
        s.setCurrentArchitecture(blank(r.currentArchitecture()) ? null : r.currentArchitecture().stripTrailing());
        s.setConstraints(strip(r.constraints()));
        s.setAvailableEvidence(blank(r.availableEvidence()) ? null : r.availableEvidence().stripTrailing());
        s.setDecisionOptions(optionsJson(r.options()));
        s.setAffectedSystems(csv(r.affectedSystems(), false));
        s.setRelevantCompetencies(csv(r.relevantCompetencies(), true));
        s.setUpdatedAt(OffsetDateTime.now());
        scenarioRepository.save(s);
    }

    private void requireComplete(DecisionScenario s) {
        List<String> missing = new ArrayList<>();
        if (blank(s.getBusinessContext())) missing.add("the business context");
        if (blank(s.getEngineeringContext())) missing.add("the engineering context");
        if (blank(s.getProblem())) missing.add("the problem");
        if (blank(s.getConstraints())) missing.add("the constraints");
        if (!missing.isEmpty()) throw bad("Before publishing, add " + String.join(", ", missing) + ".");
    }

    /** [{id,label,summary}], ids unique slugs of the labels; null when there are no options. */
    private String optionsJson(List<DecisionOption> options) {
        if (options == null) return null;
        List<Map<String, String>> out = new ArrayList<>();
        Set<String> ids = new HashSet<>();
        for (DecisionOption o : options) {
            if (o == null || trimmed(o.label()).isEmpty()) {
                if (o != null && !trimmed(o.summary()).isEmpty()) throw bad("Give every suggested option a name.");
                continue;
            }
            String base = !trimmed(o.id()).isEmpty() ? trimmed(o.id())
                    : trimmed(o.label()).toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
            if (base.isEmpty()) base = "option";
            String id = base;
            for (int n = 2; !ids.add(id); n++) id = base + "-" + n;
            Map<String, String> m = new LinkedHashMap<>();
            m.put("id", id);
            m.put("label", trimmed(o.label()));
            m.put("summary", trimmed(o.summary()));
            out.add(m);
        }
        if (out.isEmpty()) return null;
        try {
            return objectMapper.writeValueAsString(out);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException(e);
        }
    }

    private List<DecisionOption> parseOptions(String json) {
        if (blank(json)) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<List<Map<String, String>>>() {}).stream()
                    .map(m -> new DecisionOption(m.get("id"), m.get("label"), m.get("summary")))
                    .toList();
        } catch (JsonProcessingException e) {
            return List.of(); // hand-seeded JSON that doesn't parse: the editor starts the list afresh
        }
    }

    private DecisionDetail detail(DecisionScenario s) {
        return new DecisionDetail(s.getId(), s.getCompanyId(), s.getTitle(), s.getCategory(), s.getDifficulty(), s.getIndustry(),
                s.getBusinessContext(), s.getEngineeringContext(), s.getProblem(), s.getCurrentArchitecture(), s.getConstraints(),
                s.getAvailableEvidence(), parseOptions(s.getDecisionOptions()), s.getAffectedSystems(), s.getRelevantCompetencies(),
                s.getPublication(), decisionRepository.countByScenarioId(s.getId()));
    }

    private DecisionScenario find(UUID id) {
        return scenarioRepository.findById(id).orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Decision scenario not found."));
    }

    /** "Payment Service,  Ledger ," -> "Payment Service, Ledger"; skills are upper-cased keys. */
    private static String csv(String value, boolean keys) {
        if (blank(value)) return null;
        String joined = Arrays.stream(value.split(","))
                .map(String::trim)
                .filter(v -> !v.isEmpty())
                .map(v -> keys ? v.toUpperCase().replaceAll("[^A-Z0-9]+", "_").replaceAll("^_|_$", "") : v)
                .distinct()
                .collect(Collectors.joining(keys ? "," : ", "));
        return joined.isEmpty() ? null : joined;
    }

    private static String upper(String s) {
        return s == null ? "" : s.trim().toUpperCase();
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

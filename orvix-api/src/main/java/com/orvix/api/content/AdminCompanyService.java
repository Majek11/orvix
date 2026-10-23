package com.orvix.api.content;

import com.orvix.api.admin.AdminAccess;
import com.orvix.api.audit.service.AuditService;
import com.orvix.api.common.PageResponse;
import com.orvix.api.content.CompanyDtos.*;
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
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.*;
import java.util.regex.Pattern;

/**
 * The admin editor for companies and their structure: teams, sprints, products and repositories.
 *
 * <p>A company is built as a draft and published when it has a brand and somewhere to work (a team
 * with a sprint, a product with a repository). Onboarding and the catalog additionally require at
 * least one published ticket. Structure is only deleted while empty: tickets, incidents and
 * engineers' work reference it. Every change is audited against the company.
 */
@Service
public class AdminCompanyService {

    /** The industries onboarding offers; companies.industry must be one of them to be matched. */
    static final List<String> INDUSTRIES = List.of("FinTech", "Healthcare", "Media", "Cloud Infrastructure", "Artificial Intelligence",
            "E-commerce", "Supply Chain", "Mobility", "Education", "Cybersecurity", "Energy");
    static final List<String> EMPLOYEE_COUNTS = List.of("11-50", "51-200", "201-500", "501-1000", "1000+");
    static final List<String> STAGES = List.of("Bootstrapped", "Seed", "Series A", "Series B", "Series C", "Growth");
    static final List<String> SPRINT_STATUSES = List.of("PLANNED", "ACTIVE", "COMPLETED");
    /** Onboarding matches an engineer's chosen technologies against these words in a repository's language. */
    static final List<String> LANGUAGES = List.of("Java", "Kotlin", "Go", "Python", "TypeScript", "Rust", "C++");
    private static final Pattern HEX = Pattern.compile("^#[0-9A-Fa-f]{6}$");

    private final AdminAccess access;
    private final AuditService auditService;
    private final CompanyRepository companyRepository;
    private final TeamRepository teamRepository;
    private final SprintRepository sprintRepository;
    private final ProductRepository productRepository;
    private final RepositoryRepository repositoryRepository;
    private final WorkAssignmentRepository ticketRepository;
    private final JdbcTemplate jdbc;

    public AdminCompanyService(AdminAccess access, AuditService auditService, CompanyRepository companyRepository,
                               TeamRepository teamRepository, SprintRepository sprintRepository, ProductRepository productRepository,
                               RepositoryRepository repositoryRepository, WorkAssignmentRepository ticketRepository, JdbcTemplate jdbc) {
        this.access = access;
        this.auditService = auditService;
        this.companyRepository = companyRepository;
        this.teamRepository = teamRepository;
        this.sprintRepository = sprintRepository;
        this.productRepository = productRepository;
        this.repositoryRepository = repositoryRepository;
        this.ticketRepository = ticketRepository;
        this.jdbc = jdbc;
    }

    public CompanyOptions options(UUID adminId) {
        access.requireAdmin(adminId);
        return new CompanyOptions(INDUSTRIES, EMPLOYEE_COUNTS, STAGES, SPRINT_STATUSES, LANGUAGES);
    }

    @Transactional(readOnly = true)
    public PageResponse<CompanyRow> list(UUID adminId, String q, String publication, int page, int size) {
        access.requireAdmin(adminId);
        String needle = q == null || q.isBlank() ? null : q.trim().toLowerCase();
        Publication only = publication == null || publication.isBlank() ? null : Publication.parse(publication);
        List<CompanyRow> rows = companyRepository.findAll().stream()
                .filter(c -> only == null || only.name().equals(c.getPublication()))
                .filter(c -> needle == null || c.getName().toLowerCase().contains(needle)
                        || (c.getIndustry() != null && c.getIndustry().toLowerCase().contains(needle)))
                .sorted(Comparator.comparing(c -> c.getName().toLowerCase()))
                .map(c -> {
                    List<Team> teams = teamRepository.findByCompanyId(c.getId());
                    int sprints = teams.stream().mapToInt(t -> sprintRepository.findByTeamId(t.getId()).size()).sum();
                    return new CompanyRow(c.getId(), c.getName(), c.getIndustry(), c.getTagline(), c.getBrandColor(), c.getPublication(),
                            teams.size(), sprints, publishedTickets(c.getId()), engineers(c.getId()),
                            c.getUpdatedAt() != null ? c.getUpdatedAt() : c.getCreatedAt());
                })
                .toList();
        int p = PageResponse.page(page);
        int s = PageResponse.size(size);
        int from = Math.min(p * s, rows.size());
        int to = Math.min(from + s, rows.size());
        return new PageResponse<>(rows.subList(from, to), p, s, rows.size(), (rows.size() + s - 1) / s);
    }

    @Transactional(readOnly = true)
    public CompanyDetail get(UUID adminId, UUID companyId) {
        access.requireAdmin(adminId);
        return detail(company(companyId));
    }

    // ── Company ──────────────────────────────────────────────────────────────

    @Transactional
    public CompanyDetail create(UUID adminId, CompanyRequest r) {
        access.requireAdmin(adminId);
        Company c = Company.draft();
        apply(c, r);
        companyRepository.save(c);
        audit(adminId, "Company Created", c.getId(), c.getName());
        return detail(c);
    }

    @Transactional
    public CompanyDetail update(UUID adminId, UUID companyId, CompanyRequest r) {
        access.requireAdmin(adminId);
        Company c = company(companyId);
        apply(c, r);
        if (Publication.PUBLISHED.name().equals(c.getPublication())) requireComplete(c);
        companyRepository.save(c);
        audit(adminId, "Company Edited", c.getId(), c.getName());
        return detail(c);
    }

    @Transactional
    public CompanyDetail setPublication(UUID adminId, UUID companyId, String value) {
        access.requireAdmin(adminId);
        Company c = company(companyId);
        Publication target = Publication.parse(value);
        String before = c.getPublication();
        if (target == Publication.PUBLISHED) requireComplete(c);
        c.setPublication(target.name());
        companyRepository.save(c);
        audit(adminId, "Company " + (target == Publication.PUBLISHED ? "Published" : target == Publication.ARCHIVED ? "Archived" : "Unpublished"),
                c.getId(), c.getName() + ": " + before + " -> " + target.name());
        return detail(c);
    }

    private void apply(Company c, CompanyRequest r) {
        if (r == null) throw bad("Fill in the company.");
        String name = text(r.name());
        if (name.isEmpty()) throw bad("Give the company a name.");
        if (name.length() > 255) throw bad("Keep the name under 255 characters.");
        boolean taken = companyRepository.findAll().stream()
                .anyMatch(o -> !o.getId().equals(c.getId()) && o.getName().equalsIgnoreCase(name));
        if (taken) throw bad("Another company is already called " + name + ".");
        String industry = text(r.industry());
        if (!INDUSTRIES.contains(industry)) throw bad("Choose an industry from the list (it's what onboarding matches on).");
        String tagline = text(r.tagline());
        if (tagline.length() > 160) throw bad("Keep the tagline under 160 characters.");
        String color = text(r.brandColor());
        if (!color.isEmpty()) {
            if (!HEX.matcher(color).matches()) throw bad("Write the brand colour as a hex code like #1D4ED8.");
            double contrast = contrastWithWhite(color);
            if (contrast < 4.5) {
                throw bad(String.format(Locale.ROOT,
                        "Choose a darker brand colour: white text on %s has a contrast of %.1f:1 and needs at least 4.5:1.", color, contrast));
            }
        }
        if (r.foundedYear() != null && (r.foundedYear() < 1900 || r.foundedYear() > Year.now().getValue())) {
            throw bad("The founding year must be between 1900 and this year.");
        }
        String employees = text(r.employeeCount());
        if (!employees.isEmpty() && !EMPLOYEE_COUNTS.contains(employees)) throw bad("Choose a company size from the list.");
        String stage = text(r.stage());
        if (!stage.isEmpty() && !STAGES.contains(stage)) throw bad("Choose a stage from the list.");
        if (text(r.headquarters()).length() > 120) throw bad("Keep the headquarters under 120 characters.");

        c.edit(name, industry, nullable(r.description()), nullable(r.mission()), nullable(r.engineeringCulture()),
                nullable(r.technicalPhilosophy()), nullable(tagline), color.isEmpty() ? null : color.toUpperCase(Locale.ROOT),
                nullable(r.headquarters()), r.foundedYear(), nullable(employees), nullable(stage), nullable(r.customers()),
                list(r.techStack(), ",", ", "), list(r.values(), "\n", "\n"));
    }

    /** What engineers need to see a real company and somewhere to work in it. */
    private void requireComplete(Company c) {
        List<String> missing = new ArrayList<>();
        if (blank(c.getDescription())) missing.add("a description");
        if (blank(c.getTagline())) missing.add("a tagline");
        if (blank(c.getBrandColor())) missing.add("a brand colour");
        if (blank(c.getMission())) missing.add("the mission");
        List<Team> teams = teamRepository.findByCompanyId(c.getId());
        if (teams.stream().noneMatch(t -> !sprintRepository.findByTeamId(t.getId()).isEmpty())) missing.add("a team with a sprint");
        List<Product> products = productRepository.findByCompanyId(c.getId());
        if (products.stream().noneMatch(p -> !repositoryRepository.findByProductId(p.getId()).isEmpty())) {
            missing.add("a product with a repository");
        }
        if (!missing.isEmpty()) throw bad("Before publishing, add " + String.join(", ", missing) + ".");
    }

    // ── Teams and sprints ────────────────────────────────────────────────────

    @Transactional
    public CompanyDetail addTeam(UUID adminId, UUID companyId, TeamRequest r) {
        access.requireAdmin(adminId);
        Company c = company(companyId);
        Team t = Team.create(c.getId());
        applyTeam(t, r);
        audit(adminId, "Team Added", c.getId(), c.getName() + ": " + t.getName());
        return detail(c);
    }

    @Transactional
    public CompanyDetail updateTeam(UUID adminId, UUID teamId, TeamRequest r) {
        access.requireAdmin(adminId);
        Team t = find(teamRepository.findById(teamId), "Team");
        applyTeam(t, r);
        Company c = company(t.getCompanyId());
        audit(adminId, "Team Edited", c.getId(), c.getName() + ": " + t.getName());
        return detail(c);
    }

    @Transactional
    public CompanyDetail deleteTeam(UUID adminId, UUID teamId) {
        access.requireAdmin(adminId);
        Team t = find(teamRepository.findById(teamId), "Team");
        if (!sprintRepository.findByTeamId(teamId).isEmpty()) throw conflict("Delete or move this team's sprints first.");
        Company c = company(t.getCompanyId());
        teamRepository.delete(t);
        audit(adminId, "Team Deleted", c.getId(), c.getName() + ": " + t.getName());
        return detail(c);
    }

    @Transactional
    public CompanyDetail addSprint(UUID adminId, UUID teamId, SprintRequest r) {
        access.requireAdmin(adminId);
        Team t = find(teamRepository.findById(teamId), "Team");
        Sprint s = Sprint.create(t.getId());
        applySprint(s, r);
        Company c = company(t.getCompanyId());
        audit(adminId, "Sprint Added", c.getId(), c.getName() + ": " + t.getName() + " / " + s.getTitle());
        return detail(c);
    }

    @Transactional
    public CompanyDetail updateSprint(UUID adminId, UUID sprintId, SprintRequest r) {
        access.requireAdmin(adminId);
        Sprint s = find(sprintRepository.findById(sprintId), "Sprint");
        applySprint(s, r);
        Team t = find(teamRepository.findById(s.getTeamId()), "Team");
        Company c = company(t.getCompanyId());
        audit(adminId, "Sprint Edited", c.getId(), c.getName() + ": " + s.getTitle());
        return detail(c);
    }

    @Transactional
    public CompanyDetail deleteSprint(UUID adminId, UUID sprintId) {
        access.requireAdmin(adminId);
        Sprint s = find(sprintRepository.findById(sprintId), "Sprint");
        long tickets = count("SELECT count(*) FROM work_assignments WHERE sprint_id = ?", sprintId);
        if (tickets > 0) throw conflict("This sprint has " + plural(tickets, "ticket") + ". Move them to another sprint or archive them first.");
        Team t = find(teamRepository.findById(s.getTeamId()), "Team");
        Company c = company(t.getCompanyId());
        jdbc.update("DELETE FROM tasks WHERE sprint_id = ?", sprintId); // legacy rows, never shown
        sprintRepository.delete(s);
        audit(adminId, "Sprint Deleted", c.getId(), c.getName() + ": " + s.getTitle());
        return detail(c);
    }

    // ── Products and repositories ────────────────────────────────────────────

    @Transactional
    public CompanyDetail addProduct(UUID adminId, UUID companyId, ProductRequest r) {
        access.requireAdmin(adminId);
        Company c = company(companyId);
        Product p = Product.create(c.getId());
        applyProduct(p, r);
        audit(adminId, "Product Added", c.getId(), c.getName() + ": " + p.getName());
        return detail(c);
    }

    @Transactional
    public CompanyDetail updateProduct(UUID adminId, UUID productId, ProductRequest r) {
        access.requireAdmin(adminId);
        Product p = find(productRepository.findById(productId), "Product");
        applyProduct(p, r);
        Company c = company(p.getCompanyId());
        audit(adminId, "Product Edited", c.getId(), c.getName() + ": " + p.getName());
        return detail(c);
    }

    @Transactional
    public CompanyDetail deleteProduct(UUID adminId, UUID productId) {
        access.requireAdmin(adminId);
        Product p = find(productRepository.findById(productId), "Product");
        if (!repositoryRepository.findByProductId(productId).isEmpty()) throw conflict("Delete this product's repositories first.");
        long components = count("SELECT count(*) FROM architecture_components WHERE product_id = ?", productId);
        if (components > 0) throw conflict("This product has an architecture diagram engineers read; it can't be deleted.");
        Company c = company(p.getCompanyId());
        productRepository.delete(p);
        audit(adminId, "Product Deleted", c.getId(), c.getName() + ": " + p.getName());
        return detail(c);
    }

    @Transactional
    public CompanyDetail addRepository(UUID adminId, UUID productId, RepositoryRequest r) {
        access.requireAdmin(adminId);
        Product p = find(productRepository.findById(productId), "Product");
        Repository repo = Repository.create(p.getId());
        applyRepository(repo, r);
        Company c = company(p.getCompanyId());
        audit(adminId, "Repository Added", c.getId(), c.getName() + ": " + repo.getName());
        return detail(c);
    }

    @Transactional
    public CompanyDetail updateRepository(UUID adminId, UUID repositoryId, RepositoryRequest r) {
        access.requireAdmin(adminId);
        Repository repo = find(repositoryRepository.findById(repositoryId), "Repository");
        applyRepository(repo, r);
        Product p = find(productRepository.findById(repo.getProductId()), "Product");
        Company c = company(p.getCompanyId());
        audit(adminId, "Repository Edited", c.getId(), c.getName() + ": " + repo.getName());
        return detail(c);
    }

    @Transactional
    public CompanyDetail deleteRepository(UUID adminId, UUID repositoryId) {
        access.requireAdmin(adminId);
        Repository repo = find(repositoryRepository.findById(repositoryId), "Repository");
        long tickets = count("SELECT count(*) FROM work_assignments WHERE repository_id = ?", repositoryId);
        if (tickets > 0) throw conflict("This repository is used by " + plural(tickets, "ticket") + "; point them at another repository first.");
        long work = count("SELECT count(*) FROM contributions WHERE repository_id = ?", repositoryId);
        if (work > 0) throw conflict("Engineers have submitted work against this repository; it can't be deleted.");
        Product p = find(productRepository.findById(repo.getProductId()), "Product");
        Company c = company(p.getCompanyId());
        jdbc.update("UPDATE tasks SET repository_id = NULL WHERE repository_id = ?", repositoryId);
        repositoryRepository.delete(repo);
        audit(adminId, "Repository Deleted", c.getId(), c.getName() + ": " + repo.getName());
        return detail(c);
    }

    // ── internals ────────────────────────────────────────────────────────────

    private void applyTeam(Team t, TeamRequest r) {
        if (r == null || text(r.name()).isEmpty()) throw bad("Give the team a name.");
        if (text(r.name()).length() > 255) throw bad("Keep the team name under 255 characters.");
        t.edit(text(r.name()), nullable(r.description()), nullable(r.responsibilities()), nullable(r.currentInitiative()));
        teamRepository.save(t);
    }

    private void applySprint(Sprint s, SprintRequest r) {
        if (r == null || text(r.title()).isEmpty()) throw bad("Give the sprint a title.");
        if (text(r.title()).length() > 255) throw bad("Keep the sprint title under 255 characters.");
        String status = r.status() == null ? "ACTIVE" : r.status().trim().toUpperCase(Locale.ROOT);
        if (!SPRINT_STATUSES.contains(status)) throw bad("Choose Planned, Active or Completed.");
        if (r.startDate() != null && r.endDate() != null && r.endDate().isBefore(r.startDate())) {
            throw bad("The sprint must end after it starts.");
        }
        s.edit(text(r.title()), nullable(r.goal()), status, at(r.startDate()), at(r.endDate()));
        sprintRepository.save(s);
    }

    private void applyProduct(Product p, ProductRequest r) {
        if (r == null || text(r.name()).isEmpty()) throw bad("Give the product a name.");
        if (text(r.name()).length() > 255) throw bad("Keep the product name under 255 characters.");
        p.edit(text(r.name()), nullable(r.description()), nullable(r.businessPurpose()), nullable(r.targetUsers()),
                nullable(r.technicalContext()), nullable(r.architectureOverview()));
        productRepository.save(p);
    }

    private void applyRepository(Repository repo, RepositoryRequest r) {
        if (r == null || text(r.name()).isEmpty()) throw bad("Give the repository a name.");
        String language = text(r.language());
        if (language.isEmpty()) throw bad("Add the repository's language, e.g. Go 1.23.");
        boolean matchable = LANGUAGES.stream().anyMatch(l -> language.toLowerCase(Locale.ROOT).contains(l.toLowerCase(Locale.ROOT)));
        if (!matchable) {
            throw bad("Start the language with one onboarding knows (" + String.join(", ", LANGUAGES) + "), e.g. \"Go 1.23\".");
        }
        repo.edit(text(r.name()), language, nullable(r.framework()));
        repositoryRepository.save(repo);
    }

    private CompanyDetail detail(Company c) {
        List<TeamDetail> teams = teamRepository.findByCompanyId(c.getId()).stream()
                .sorted(Comparator.comparing(t -> Objects.toString(t.getName(), "")))
                .map(t -> new TeamDetail(t.getId(), t.getName(), t.getDescription(), t.getResponsibilities(), t.getCurrentInitiative(),
                        sprintRepository.findByTeamId(t.getId()).stream()
                                .sorted(Comparator.comparing(s -> Objects.toString(s.getTitle(), "")))
                                .map(s -> new SprintDetail(s.getId(), s.getTitle(), s.getGoal(), s.getStatus(), date(s.getStartDate()),
                                        date(s.getEndDate()), count("SELECT count(*) FROM work_assignments WHERE sprint_id = ?", s.getId())))
                                .toList()))
                .toList();
        List<ProductDetail> products = productRepository.findByCompanyId(c.getId()).stream()
                .sorted(Comparator.comparing(p -> Objects.toString(p.getName(), "")))
                .map(p -> new ProductDetail(p.getId(), p.getName(), p.getDescription(), p.getBusinessPurpose(), p.getTargetUsers(),
                        p.getTechnicalContext(), p.getArchitectureOverview(),
                        repositoryRepository.findByProductId(p.getId()).stream()
                                .sorted(Comparator.comparing(r -> Objects.toString(r.getName(), "")))
                                .map(r -> new RepositoryDetail(r.getId(), r.getName(), r.getLanguage(), r.getFramework(),
                                        count("SELECT count(*) FROM work_assignments WHERE repository_id = ?", r.getId())))
                                .toList()))
                .toList();
        return new CompanyDetail(c.getId(), c.getName(), c.getIndustry(), c.getDescription(), c.getMission(), c.getEngineeringCulture(),
                c.getTechnicalPhilosophy(), c.getTagline(), c.getBrandColor(), c.getHeadquarters(), c.getFoundedYear(),
                c.getEmployeeCount(), c.getStage(), c.getCustomers(), c.getTechStack(), c.getCompanyValues(), c.getPublication(),
                engineers(c.getId()), publishedTickets(c.getId()), teams, products);
    }

    private long publishedTickets(UUID companyId) {
        return count("SELECT count(*) FROM work_assignments wa JOIN sprints s ON s.id = wa.sprint_id JOIN teams t ON t.id = s.team_id "
                + "WHERE t.company_id = ? AND wa.publication = 'PUBLISHED'", companyId);
    }

    private long engineers(UUID companyId) {
        return count("SELECT count(*) FROM company_enrollments WHERE company_id = ?", companyId);
    }

    private long count(String sql, UUID id) {
        Long n = jdbc.queryForObject(sql, Long.class, id);
        return n == null ? 0 : n;
    }

    private void audit(UUID adminId, String event, UUID companyId, String details) {
        auditService.logAdminAction(adminId, event, "COMPANY", companyId, details.length() > 1000 ? details.substring(0, 1000) : details);
    }

    private Company company(UUID id) {
        return find(companyRepository.findById(id), "Company");
    }

    private static <T> T find(Optional<T> value, String what) {
        return value.orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, what + " not found."));
    }

    /** WCAG contrast ratio of white text on the colour. */
    static double contrastWithWhite(String hex) {
        int rgb = Integer.parseInt(hex.substring(1), 16);
        double l = 0.2126 * channel((rgb >> 16) & 0xff) + 0.7152 * channel((rgb >> 8) & 0xff) + 0.0722 * channel(rgb & 0xff);
        return 1.05 / (l + 0.05);
    }

    private static double channel(int c) {
        double s = c / 255.0;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    }

    /** "Go,  Rust , " -> "Go, Rust"; values one per line. */
    private static String list(String value, String split, String join) {
        if (blank(value)) return null;
        String joined = String.join(join, Arrays.stream(value.split(split)).map(String::trim).filter(s -> !s.isEmpty()).distinct().toList());
        return joined.isEmpty() ? null : joined;
    }

    private static LocalDateTime at(LocalDate d) {
        return d == null ? null : d.atStartOfDay();
    }

    private static LocalDate date(LocalDateTime t) {
        return t == null ? null : t.toLocalDate();
    }

    private static String plural(long n, String noun) {
        return n + " " + noun + (n == 1 ? "" : "s");
    }

    private static String text(String s) {
        return s == null ? "" : s.trim();
    }

    private static String nullable(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }

    private static boolean blank(String s) {
        return s == null || s.isBlank();
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException conflict(String message) {
        return new ResponseStatusException(HttpStatus.CONFLICT, message);
    }
}

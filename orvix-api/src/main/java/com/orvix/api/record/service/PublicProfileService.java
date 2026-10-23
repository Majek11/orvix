package com.orvix.api.record.service;

import com.orvix.api.competency.dto.CompetencyProfileItemDTO;
import com.orvix.api.competency.service.CompetencyService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

/**
 * The public engineering record: an opt-in page at /e/{handle} listing only work Orvix verified —
 * finished tickets (approved or merged, with the real pull request and the reviewer's verdict), resolved
 * incidents, accepted decisions and demonstrated strengths. Never shows email or private details; the
 * engineer controls whether it exists, its handle, headline, bio and whether GitHub is linked.
 */
@Service
public class PublicProfileService {

    private static final Pattern HANDLE = Pattern.compile("^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$");
    /** Handles that would read as Orvix pages or collide with routes. */
    private static final Set<String> RESERVED = Set.of("admin", "api", "orvix", "support", "help", "login", "signup", "settings",
            "team", "staff", "about", "pricing", "careers", "contact", "privacy", "terms", "official", "security");

    public record Settings(String handle, boolean enabled, String headline, String bio, boolean showGithub, boolean githubConnected) {}

    public record SettingsRequest(String handle, Boolean enabled, String headline, String bio, Boolean showGithub) {}

    public record Company(String name, String brandColor, String role) {}

    public record Stats(long ticketsFinished, long incidentsResolved, long decisionsAccepted, long scenariosAnswered) {}

    public record FinishedTicket(String title, String companyName, String brandColor, String difficulty, String pullRequestUrl,
                                 String verdict, String reviewerNote, OffsetDateTime finishedAt) {}

    public record ResolvedIncident(String title, String companyName, String severity, OffsetDateTime resolvedAt) {}

    public record AcceptedDecision(String title, String scenarioTitle, String companyName, OffsetDateTime acceptedAt) {}

    public record Strength(String name, String level) {}

    public record PublicRecord(String handle, String displayName, String headline, String bio, LocalDateTime memberSince,
                               String githubUrl, Company company, Stats stats, List<FinishedTicket> tickets,
                               List<ResolvedIncident> incidents, List<AcceptedDecision> decisions, List<Strength> strengths) {}

    private final JdbcTemplate jdbc;
    private final CompetencyService competencyService;

    public PublicProfileService(JdbcTemplate jdbc, CompetencyService competencyService) {
        this.jdbc = jdbc;
        this.competencyService = competencyService;
    }

    // ── The engineer's own settings ──────────────────────────────────────────

    @Transactional(readOnly = true)
    public Settings settings(UUID userId) {
        boolean github = connectedGithub(userId) != null;
        List<Map<String, Object>> rows = jdbc.queryForList(
                "SELECT handle, enabled, headline, bio, show_github FROM public_profiles WHERE user_id = ?", userId);
        if (rows.isEmpty()) {
            return new Settings(suggestHandle(userId), false, null, null, false, github);
        }
        Map<String, Object> r = rows.get(0);
        return new Settings((String) r.get("handle"), (Boolean) r.get("enabled"), (String) r.get("headline"), (String) r.get("bio"),
                (Boolean) r.get("show_github"), github);
    }

    @Transactional
    public Settings update(UUID userId, SettingsRequest r) {
        if (r == null) throw bad("Fill in your public profile.");
        String handle = r.handle() == null ? "" : r.handle().trim().toLowerCase(Locale.ROOT);
        if (!HANDLE.matcher(handle).matches()) {
            throw bad("Use 3 to 30 lowercase letters, numbers or dashes for your handle, starting and ending with a letter or number.");
        }
        if (RESERVED.contains(handle)) throw bad("That handle is reserved. Choose another.");
        Integer taken = jdbc.queryForObject("SELECT count(*) FROM public_profiles WHERE handle = ? AND user_id <> ?", Integer.class, handle, userId);
        if (taken != null && taken > 0) throw new ResponseStatusException(HttpStatus.CONFLICT, "That handle is taken. Choose another.");
        String headline = clean(r.headline());
        if (headline != null && headline.length() > 120) throw bad("Keep your headline under 120 characters.");
        String bio = clean(r.bio());
        if (bio != null && bio.length() > 600) throw bad("Keep your bio under 600 characters.");

        jdbc.update("""
                INSERT INTO public_profiles (user_id, handle, enabled, headline, bio, show_github)
                VALUES (?, ?, ?, ?, ?, ?)
                ON CONFLICT (user_id) DO UPDATE SET handle = EXCLUDED.handle, enabled = EXCLUDED.enabled, headline = EXCLUDED.headline,
                    bio = EXCLUDED.bio, show_github = EXCLUDED.show_github, updated_at = CURRENT_TIMESTAMP""",
                userId, handle, Boolean.TRUE.equals(r.enabled()), headline, bio, Boolean.TRUE.equals(r.showGithub()));
        return settings(userId);
    }

    // ── The public page ──────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public PublicRecord publicRecord(String rawHandle) {
        String handle = rawHandle == null ? "" : rawHandle.trim().toLowerCase(Locale.ROOT);
        List<Map<String, Object>> rows = jdbc.queryForList("""
                SELECT p.user_id, p.handle, p.headline, p.bio, p.show_github, u.first_name, u.last_name, u.created_at
                FROM public_profiles p JOIN users u ON u.id = p.user_id
                WHERE p.handle = ? AND p.enabled AND u.suspended_at IS NULL""", handle);
        if (rows.isEmpty()) {
            // Same answer whether the handle doesn't exist or is switched off.
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "This engineering record isn't public.");
        }
        Map<String, Object> p = rows.get(0);
        UUID userId = (UUID) p.get("user_id");
        String name = String.join(" ", List.of(nz(p.get("first_name")), nz(p.get("last_name")))).trim();

        String github = Boolean.TRUE.equals(p.get("show_github")) ? connectedGithub(userId) : null;
        Company company = jdbc.query("""
                SELECT c.name, c.brand_color, e.role FROM company_enrollments e JOIN companies c ON c.id = e.company_id
                WHERE e.user_id = ? ORDER BY e.enrolled_at DESC LIMIT 1""",
                rs -> rs.next() ? new Company(rs.getString(1), rs.getString(2), rs.getString(3)) : null, userId);

        List<FinishedTicket> tickets = jdbc.query("""
                SELECT wa.title, co.name AS company, co.brand_color, wa.difficulty,
                       (SELECT pr.html_url FROM github_pull_requests pr WHERE pr.work_repository_link_id = l.id ORDER BY pr.created_at DESC LIMIT 1) AS pr_url,
                       (SELECT r.decision FROM engineering_reviews r WHERE r.work_repository_link_id = l.id ORDER BY r.created_at DESC LIMIT 1) AS verdict,
                       (SELECT r.strengths FROM engineering_reviews r WHERE r.work_repository_link_id = l.id ORDER BY r.created_at DESC LIMIT 1) AS strengths,
                       l.updated_at AS finished_at
                FROM engineer_assignments ea
                JOIN work_repository_links l ON l.assignment_id = ea.id
                JOIN work_assignments wa ON wa.id = ea.work_assignment_id
                JOIN sprints s ON s.id = wa.sprint_id JOIN teams t ON t.id = s.team_id JOIN companies co ON co.id = t.company_id
                WHERE ea.user_id = ? AND l.work_state IN ('APPROVED', 'COMPLETED')
                ORDER BY l.updated_at DESC LIMIT 30""",
                (rs, i) -> new FinishedTicket(rs.getString("title"), rs.getString("company"), rs.getString("brand_color"),
                        rs.getString("difficulty"), rs.getString("pr_url"), rs.getString("verdict"), excerpt(rs.getString("strengths")),
                        rs.getObject("finished_at", OffsetDateTime.class)), userId);

        List<ResolvedIncident> incidents = jdbc.query("""
                SELECT s.title, co.name AS company, i.severity, i.resolved_at
                FROM incidents i JOIN incident_scenarios s ON s.id = i.scenario_id JOIN companies co ON co.id = s.company_id
                WHERE i.user_id = ? AND i.status IN ('RESOLVED', 'POSTMORTEM')
                ORDER BY i.resolved_at DESC NULLS LAST LIMIT 30""",
                (rs, i) -> new ResolvedIncident(rs.getString("title"), rs.getString("company"), rs.getString("severity"),
                        rs.getObject("resolved_at", OffsetDateTime.class)), userId);

        List<AcceptedDecision> decisions = jdbc.query("""
                SELECT d.title, s.title AS scenario, co.name AS company, d.updated_at
                FROM architecture_decisions d JOIN decision_scenarios s ON s.id = d.scenario_id LEFT JOIN companies co ON co.id = s.company_id
                WHERE d.user_id = ? AND d.status = 'ACCEPTED'
                ORDER BY d.updated_at DESC LIMIT 30""",
                (rs, i) -> new AcceptedDecision(rs.getString("title"), rs.getString("scenario"), rs.getString("company"),
                        rs.getObject("updated_at", OffsetDateTime.class)), userId);

        Long scenarios = jdbc.queryForObject("SELECT count(*) FROM submissions WHERE user_id = ?", Long.class, userId);

        List<Strength> strengths;
        try {
            strengths = competencyService.getEngineerProfile(userId).demonstratedStrengths().stream()
                    .limit(6)
                    .map((CompetencyProfileItemDTO c) -> new Strength(c.name(), c.currentLevel() == null ? null : c.currentLevel().name()))
                    .toList();
        } catch (RuntimeException e) {
            strengths = List.of(); // a record without competency evidence yet
        }

        return new PublicRecord((String) p.get("handle"), name.isEmpty() ? "Orvix engineer" : name, (String) p.get("headline"),
                (String) p.get("bio"), ((java.sql.Timestamp) p.get("created_at")).toLocalDateTime(), github, company,
                new Stats(tickets.size(), incidents.size(), decisions.size(), scenarios == null ? 0 : scenarios),
                tickets, incidents, decisions, strengths);
    }

    // ── internals ────────────────────────────────────────────────────────────

    private String connectedGithub(UUID userId) {
        List<String> rows = jdbc.queryForList("SELECT github_username FROM github_connections WHERE user_id = ?", String.class, userId);
        return rows.isEmpty() || rows.get(0) == null ? null : "https://github.com/" + rows.get(0);
    }

    /** "Ada Obi" -> "ada-obi", made unique with a number if needed. */
    private String suggestHandle(UUID userId) {
        Map<String, Object> u = jdbc.queryForMap("SELECT first_name, last_name FROM users WHERE id = ?", userId);
        String base = (nz(u.get("first_name")) + "-" + nz(u.get("last_name"))).toLowerCase(Locale.ROOT)
                .replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
        if (base.length() < 3) base = "engineer";
        if (base.length() > 26) base = base.substring(0, 26).replaceAll("-+$", "");
        String candidate = base;
        for (int n = 2; n < 1000; n++) {
            Integer used = jdbc.queryForObject("SELECT count(*) FROM public_profiles WHERE handle = ?", Integer.class, candidate);
            if ((used == null || used == 0) && !RESERVED.contains(candidate)) return candidate;
            candidate = base + "-" + n;
        }
        return base + "-" + userId.toString().substring(0, 4);
    }

    private static String excerpt(String s) {
        if (s == null || s.isBlank()) return null;
        String one = s.replaceAll("\\s+", " ").trim();
        return one.length() <= 220 ? one : one.substring(0, 219).trim() + "…";
    }

    private static String clean(String s) {
        return s == null || s.isBlank() ? null : s.strip();
    }

    private static String nz(Object o) {
        return o == null ? "" : o.toString().trim();
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}

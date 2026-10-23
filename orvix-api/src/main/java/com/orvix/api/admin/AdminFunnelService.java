package com.orvix.api.admin;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Where engineers drop off, computed from data Orvix already stores (no extra tracking).
 *
 * <p>The cohort is engineer accounts created in the last {@code days} days (0 = all time). Each stage
 * counts cohort members who reached it, in order: signed up, verified, onboarded, linked a repository,
 * opened a pull request, got a review, finished a ticket (approved or merged), started a second ticket.
 * The ticket table shows, for every ticket an engineer has started, how far people get and how many
 * stalled (started more than 7 days ago with no pull request).
 */
@Service
public class AdminFunnelService {

    public record Stage(String key, String label, long count) {}

    public record TicketFunnel(UUID id, String title, String companyName, int sequence, long started, long withRepository,
                               long withPullRequest, long finished, long stalled) {}

    public record Activity(long scenarioAnswers, long incidentsStarted, long decisionsProposed) {}

    public record Funnel(int days, List<Stage> stages, List<TicketFunnel> tickets, Activity activity) {}

    private static final String FINISHED = "('APPROVED', 'COMPLETED')";

    private final AdminAccess access;
    private final JdbcTemplate jdbc;

    public AdminFunnelService(AdminAccess access, JdbcTemplate jdbc) {
        this.access = access;
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public Funnel funnel(UUID adminId, int days) {
        access.requireAdmin(adminId);
        int window = Math.max(0, Math.min(days, 3650));
        // Cohort filter, reused by every query: engineers created inside the window.
        String cohort = "u.role = 'ENGINEER'" + (window > 0 ? " AND u.created_at >= now() - make_interval(days => " + window + ")" : "");

        Map<String, Object> c = jdbc.queryForMap("""
                WITH cohort AS (SELECT u.id, u.email_verified FROM users u WHERE %s),
                links AS (
                    SELECT ea.user_id, l.id AS link_id, l.work_state
                    FROM engineer_assignments ea JOIN work_repository_links l ON l.assignment_id = ea.id
                    WHERE ea.user_id IN (SELECT id FROM cohort))
                SELECT
                  (SELECT count(*) FROM cohort) AS signed_up,
                  (SELECT count(*) FROM cohort WHERE email_verified) AS verified,
                  (SELECT count(*) FROM cohort c JOIN engineer_profiles p ON p.user_id = c.id) AS onboarded,
                  (SELECT count(DISTINCT user_id) FROM links) AS repository,
                  (SELECT count(DISTINCT l.user_id) FROM links l JOIN github_pull_requests pr ON pr.work_repository_link_id = l.link_id) AS pull_request,
                  (SELECT count(DISTINCT l.user_id) FROM links l JOIN engineering_reviews r ON r.work_repository_link_id = l.link_id) AS reviewed,
                  (SELECT count(DISTINCT user_id) FROM links WHERE work_state IN %s) AS finished,
                  (SELECT count(*) FROM (SELECT ea.user_id FROM engineer_assignments ea WHERE ea.user_id IN (SELECT id FROM cohort)
                                         GROUP BY ea.user_id HAVING count(*) >= 2) x) AS second_ticket
                """.formatted(cohort, FINISHED));

        List<Stage> stages = List.of(
                new Stage("SIGNED_UP", "Signed up", n(c.get("signed_up"))),
                new Stage("VERIFIED", "Verified their email", n(c.get("verified"))),
                new Stage("ONBOARDED", "Finished onboarding", n(c.get("onboarded"))),
                new Stage("REPOSITORY", "Linked a repository", n(c.get("repository"))),
                new Stage("PULL_REQUEST", "Opened a pull request", n(c.get("pull_request"))),
                new Stage("REVIEWED", "Got a review", n(c.get("reviewed"))),
                new Stage("FINISHED", "Finished a ticket", n(c.get("finished"))),
                new Stage("SECOND_TICKET", "Started a second ticket", n(c.get("second_ticket"))));

        List<TicketFunnel> tickets = new ArrayList<>();
        jdbc.query("""
                WITH cohort AS (SELECT u.id FROM users u WHERE %s)
                SELECT wa.id, wa.title, co.name AS company, wa.sequence,
                       count(DISTINCT ea.id) AS started,
                       count(DISTINCT l.id) AS with_repo,
                       count(DISTINCT pr.work_repository_link_id) AS with_pr,
                       count(DISTINCT l.id) FILTER (WHERE l.work_state IN %s) AS finished,
                       count(DISTINCT ea.id) FILTER (WHERE ea.status = 'ACTIVE' AND ea.assigned_at < now() - interval '7 days'
                                                     AND pr.work_repository_link_id IS NULL) AS stalled
                FROM engineer_assignments ea
                JOIN work_assignments wa ON wa.id = ea.work_assignment_id
                JOIN sprints s ON s.id = wa.sprint_id JOIN teams t ON t.id = s.team_id JOIN companies co ON co.id = t.company_id
                LEFT JOIN work_repository_links l ON l.assignment_id = ea.id
                LEFT JOIN github_pull_requests pr ON pr.work_repository_link_id = l.id
                WHERE ea.user_id IN (SELECT id FROM cohort)
                GROUP BY wa.id, wa.title, co.name, wa.sequence
                ORDER BY started DESC, co.name, wa.sequence
                LIMIT 50
                """.formatted(cohort, FINISHED), rs -> {
            tickets.add(new TicketFunnel(rs.getObject("id", UUID.class), rs.getString("title"), rs.getString("company"),
                    rs.getInt("sequence"), rs.getLong("started"), rs.getLong("with_repo"), rs.getLong("with_pr"),
                    rs.getLong("finished"), rs.getLong("stalled")));
        });

        Map<String, Object> a = jdbc.queryForMap("""
                WITH cohort AS (SELECT u.id FROM users u WHERE %s)
                SELECT (SELECT count(*) FROM submissions WHERE user_id IN (SELECT id FROM cohort)) AS scenarios,
                       (SELECT count(*) FROM incidents WHERE user_id IN (SELECT id FROM cohort)) AS incidents,
                       (SELECT count(*) FROM architecture_decisions WHERE user_id IN (SELECT id FROM cohort)) AS decisions
                """.formatted(cohort));

        return new Funnel(window, stages, tickets,
                new Activity(n(a.get("scenarios")), n(a.get("incidents")), n(a.get("decisions"))));
    }

    private static long n(Object o) {
        return o == null ? 0 : ((Number) o).longValue();
    }
}

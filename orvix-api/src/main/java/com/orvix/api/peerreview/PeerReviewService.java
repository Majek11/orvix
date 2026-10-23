package com.orvix.api.peerreview;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.audit.service.AuditService;
import com.orvix.api.github.repository.WorkRepositoryLinkRepository;
import com.orvix.api.notification.ReviewNotificationEvent;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Peer review: engineers who have shipped work review other engineers' pull requests.
 *
 * <p>Advisory only. A peer review never approves work, changes its state or writes competency evidence —
 * those stay with reviewers (ADR 0001), so a second account can't be used to grade your own work. The
 * author asks for peer review per pull request, which is also their consent to show the diff to other
 * engineers; each submission round takes at most {@link #MAX_REVIEWS_PER_ROUND} peer reviews. The author
 * rates each review helpful or not, and that rating is the reviewer's track record.
 */
@Service
public class PeerReviewService {

    static final int MAX_REVIEWS_PER_ROUND = 2;
    static final int DAILY_LIMIT = 10;
    static final int MAX_TEXT = 4000;
    static final int MAX_FILE_COMMENTS = 30;
    static final int MAX_FILE_COMMENT = 1000;

    private static final String OPEN_STATES = "('PR_SUBMITTED', 'UNDER_REVIEW', 'UPDATED')";
    private static final List<String> REVIEWER_ROLES = List.of("ADMIN", "REVIEWER", "FACILITATOR");

    public record QueueItem(UUID linkId, String ticketTitle, String companyName, String brandColor, String difficulty,
                            String authorName, int round, int reviewsSoFar, LocalDateTime requestedAt) {}

    public record Queue(boolean eligible, String notEligibleReason, long reviewsGiven, long ratedHelpful, List<QueueItem> items) {}

    public record FileComment(String path, Integer line, String comment) {}

    public record PeerReview(UUID id, String reviewerName, int round, String summary, String strengths, String suggestions,
                             String questions, List<FileComment> fileComments, Boolean helpful, LocalDateTime createdAt) {}

    public record Submission(UUID linkId, String ticketTitle, String ticketDescription, List<String> acceptanceCriteria,
                             String companyName, String brandColor, String authorName, int round, int prNumber, String prTitle,
                             String prDescription, String prUrl, PullRequestDiffs.Diff diff, PeerReview myReview) {}

    /** What the author (or a reviewer looking at their work) sees. */
    public record AuthorView(boolean requested, boolean canRequest, int round, List<PeerReview> reviews) {}

    public record SubmitRequest(String summary, String strengths, String suggestions, String questions, List<FileComment> fileComments) {}

    public record RatingRequest(Boolean helpful) {}

    private record OpenLink(UUID linkId, UUID authorId, UUID workAssignmentId, int round, boolean requested, String state) {}

    private final JdbcTemplate jdbc;
    private final WorkRepositoryLinkRepository links;
    private final PullRequestDiffs diffs;
    private final AuditService audit;
    private final ApplicationEventPublisher events;
    private final ObjectMapper json;

    public PeerReviewService(JdbcTemplate jdbc, WorkRepositoryLinkRepository links, PullRequestDiffs diffs, AuditService audit,
                             ApplicationEventPublisher events, ObjectMapper json) {
        this.jdbc = jdbc;
        this.links = links;
        this.diffs = diffs;
        this.audit = audit;
        this.events = events;
        this.json = json;
    }

    // ── Reviewing others ─────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public Queue queue(UUID userId) {
        long given = count("SELECT count(*) FROM peer_reviews WHERE reviewer_id = ?", userId);
        long helpful = count("SELECT count(*) FROM peer_reviews WHERE reviewer_id = ? AND helpful", userId);
        String reason = ineligibility(userId);
        if (reason != null) return new Queue(false, reason, given, helpful, List.of());

        List<QueueItem> items = jdbc.query("""
                WITH open AS (
                    SELECT l.id, l.peer_review_requested_at, ea.user_id AS author_id, ea.work_assignment_id,
                           (SELECT count(*) FROM engineering_reviews r WHERE r.work_repository_link_id = l.id) + 1 AS round
                    FROM work_repository_links l JOIN engineer_assignments ea ON ea.id = l.assignment_id
                    WHERE l.peer_review_requested_at IS NOT NULL AND l.work_state IN %s AND ea.user_id <> ?
                      AND EXISTS (SELECT 1 FROM github_pull_requests pr WHERE pr.work_repository_link_id = l.id)
                )
                SELECT o.id, o.round, o.peer_review_requested_at, wa.title, wa.difficulty, co.name AS company, co.brand_color,
                       u.first_name, u.last_name,
                       (SELECT count(*) FROM peer_reviews p WHERE p.work_repository_link_id = o.id AND p.iteration_number = o.round) AS so_far,
                       EXISTS (SELECT 1 FROM peer_reviews p WHERE p.work_repository_link_id = o.id AND p.iteration_number = o.round
                               AND p.reviewer_id = ?) AS mine
                FROM open o
                JOIN users u ON u.id = o.author_id AND u.suspended_at IS NULL
                JOIN work_assignments wa ON wa.id = o.work_assignment_id
                LEFT JOIN sprints s ON s.id = wa.sprint_id LEFT JOIN teams t ON t.id = s.team_id LEFT JOIN companies co ON co.id = t.company_id
                ORDER BY so_far ASC, o.peer_review_requested_at ASC
                LIMIT 100""".formatted(OPEN_STATES),
                (rs, i) -> rs.getBoolean("mine") || rs.getInt("so_far") >= MAX_REVIEWS_PER_ROUND ? null
                        : new QueueItem(rs.getObject("id", UUID.class), rs.getString("title"), rs.getString("company"),
                                rs.getString("brand_color"), rs.getString("difficulty"),
                                shortName(rs.getString("first_name"), rs.getString("last_name")), rs.getInt("round"),
                                rs.getInt("so_far"), rs.getObject("peer_review_requested_at", LocalDateTime.class)),
                userId, userId);
        return new Queue(true, null, given, helpful, items.stream().filter(java.util.Objects::nonNull).limit(30).toList());
    }

    /** Not transactional: the GitHub fetch can take seconds and mustn't hold a database connection. */
    public Submission submission(UUID userId, UUID linkId) {
        OpenLink link = openForPeer(userId, linkId);
        PeerReview mine = reviewsOf(linkId, "AND p.reviewer_id = ? AND p.iteration_number = ?", userId, link.round())
                .stream().findFirst().orElse(null);
        if (mine == null) requireRoom(link);

        Map<String, Object> ticket = jdbc.queryForMap("""
                SELECT wa.title, wa.description, co.name AS company, co.brand_color, u.first_name, u.last_name
                FROM work_assignments wa JOIN users u ON u.id = ?
                LEFT JOIN sprints s ON s.id = wa.sprint_id LEFT JOIN teams t ON t.id = s.team_id LEFT JOIN companies co ON co.id = t.company_id
                WHERE wa.id = ?""", link.authorId(), link.workAssignmentId());
        List<String> criteria = jdbc.queryForList(
                "SELECT description FROM acceptance_criteria WHERE work_assignment_id = ? ORDER BY sort_order", String.class,
                link.workAssignmentId());
        Map<String, Object> pr = jdbc.queryForMap("""
                SELECT pr.id, pr.pr_number, pr.title, pr.description, pr.html_url, r.owner, r.name
                FROM github_pull_requests pr
                JOIN work_repository_links l ON l.id = pr.work_repository_link_id
                JOIN github_repositories r ON r.id = l.github_repository_id
                WHERE pr.work_repository_link_id = ? ORDER BY pr.created_at DESC LIMIT 1""", linkId);

        int prNumber = ((Number) pr.get("pr_number")).intValue();
        PullRequestDiffs.Diff diff = diffs.fetch(link.authorId(), (UUID) pr.get("id"), (String) pr.get("owner"), (String) pr.get("name"), prNumber);
        return new Submission(linkId, (String) ticket.get("title"), (String) ticket.get("description"), criteria,
                (String) ticket.get("company"), (String) ticket.get("brand_color"),
                shortName((String) ticket.get("first_name"), (String) ticket.get("last_name")), link.round(), prNumber,
                (String) pr.get("title"), (String) pr.get("description"), (String) pr.get("html_url"), diff, mine);
    }

    @Transactional
    public PeerReview submit(UUID userId, UUID linkId, SubmitRequest request) {
        // Locked: two peers submitting at once can't both take the last place in a round.
        links.lockById(linkId).orElseThrow(PeerReviewService::notFound);
        OpenLink link = openForPeer(userId, linkId);
        requireRoom(link);
        if (count("SELECT count(*) FROM peer_reviews WHERE reviewer_id = ? AND created_at > now() - interval '1 day'", userId) >= DAILY_LIMIT) {
            throw new ResponseStatusException(HttpStatus.TOO_MANY_REQUESTS,
                    "You've written " + DAILY_LIMIT + " peer reviews today. Thank you! You can write more tomorrow.");
        }

        if (request == null) throw bad("Write your review first.");
        String summary = text(request.summary(), "Your overall take");
        if (summary == null) throw bad("Write a short overall take before you send the review.");
        List<FileComment> comments = fileComments(request.fileComments());

        UUID id = UUID.randomUUID();
        try {
            jdbc.update("""
                    INSERT INTO peer_reviews (id, work_repository_link_id, reviewer_id, iteration_number, summary, strengths, suggestions,
                                              questions, file_comments)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?::jsonb)""",
                    id, linkId, userId, link.round(), summary, text(request.strengths(), "What works well"),
                    text(request.suggestions(), "What you'd change"), text(request.questions(), "Your questions"), toJson(comments));
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You've already reviewed this round of the pull request.");
        }

        String reviewerName = displayName(userId);
        audit.logEvent(userId, "PEER_REVIEW_SUBMITTED", "Peer review " + id + " of link " + linkId + " (round " + link.round() + ")");
        events.publishEvent(new ReviewNotificationEvent(link.authorId(), "A peer reviewed your pull request",
                reviewerName + " reviewed your pull request. Peer reviews are advice from another engineer; an Orvix reviewer still makes the call.",
                summary, "/journey/workspace"));
        return reviewsOf(linkId, "AND p.id = ?", id).get(0);
    }

    // ── The author's side ────────────────────────────────────────────────────

    @Transactional(readOnly = true)
    public AuthorView forAssignment(UUID userId, UUID assignmentId) {
        OpenLink link = linkOfAssignment(assignmentId);
        if (link == null) {
            requireOwnerOrReviewer(userId, ownerOf(assignmentId));
            return new AuthorView(false, false, 1, List.of());
        }
        requireOwnerOrReviewer(userId, link.authorId());
        boolean open = isOpen(link.state()) && hasPullRequest(link.linkId());
        return new AuthorView(link.requested(), open && !link.requested(), link.round(),
                reviewsOf(link.linkId(), "ORDER BY p.created_at DESC"));
    }

    @Transactional
    public AuthorView request(UUID userId, UUID assignmentId) {
        OpenLink link = ownLink(userId, assignmentId);
        if (!isOpen(link.state()) || !hasPullRequest(link.linkId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Submit your pull request for review first; then you can ask peers to look at it.");
        }
        jdbc.update("UPDATE work_repository_links SET peer_review_requested_at = COALESCE(peer_review_requested_at, CURRENT_TIMESTAMP) WHERE id = ?",
                link.linkId());
        audit.logEvent(userId, "PEER_REVIEW_REQUESTED", "Asked for peer review on link " + link.linkId());
        return forAssignment(userId, assignmentId);
    }

    @Transactional
    public AuthorView withdraw(UUID userId, UUID assignmentId) {
        OpenLink link = ownLink(userId, assignmentId);
        jdbc.update("UPDATE work_repository_links SET peer_review_requested_at = NULL WHERE id = ?", link.linkId());
        audit.logEvent(userId, "PEER_REVIEW_WITHDRAWN", "Stopped peer review on link " + link.linkId());
        return forAssignment(userId, assignmentId);
    }

    @Transactional
    public PeerReview rate(UUID userId, UUID reviewId, RatingRequest request) {
        if (request == null || request.helpful() == null) throw bad("Say whether the review was helpful.");
        List<UUID> owner = jdbc.queryForList("""
                SELECT ea.user_id FROM peer_reviews p
                JOIN work_repository_links l ON l.id = p.work_repository_link_id
                JOIN engineer_assignments ea ON ea.id = l.assignment_id
                WHERE p.id = ?""", UUID.class, reviewId);
        // Only the author rates; anyone else gets the same answer as for a missing review.
        if (owner.isEmpty() || !owner.get(0).equals(userId)) throw notFound();
        jdbc.update("UPDATE peer_reviews SET helpful = ?, rated_at = CURRENT_TIMESTAMP WHERE id = ?", request.helpful(), reviewId);
        UUID linkId = jdbc.queryForObject("SELECT work_repository_link_id FROM peer_reviews WHERE id = ?", UUID.class, reviewId);
        return reviewsOf(linkId, "AND p.id = ?", reviewId).get(0);
    }

    // ── internals ────────────────────────────────────────────────────────────

    /** Null if the user may peer review; otherwise the reason, in words for the page. */
    private String ineligibility(UUID userId) {
        String role = jdbc.queryForObject("SELECT role FROM users WHERE id = ?", String.class, userId);
        if (REVIEWER_ROLES.contains(role)) return null;
        long shipped = count("""
                SELECT count(*) FROM work_repository_links l JOIN engineer_assignments ea ON ea.id = l.assignment_id
                WHERE ea.user_id = ? AND l.work_state IN ('APPROVED', 'COMPLETED')""", userId);
        return shipped > 0 ? null : "Peer review opens once a reviewer has approved one of your own tickets.";
    }

    /** The link, if a peer may see it now: requested, awaiting review, not the peer's own work. Otherwise 404. */
    private OpenLink openForPeer(UUID userId, UUID linkId) {
        String reason = ineligibility(userId);
        if (reason != null) throw new ResponseStatusException(HttpStatus.FORBIDDEN, reason);
        List<OpenLink> rows = jdbc.query("""
                SELECT l.id, ea.user_id, ea.work_assignment_id, l.peer_review_requested_at IS NOT NULL AS requested, l.work_state,
                       (SELECT count(*) FROM engineering_reviews r WHERE r.work_repository_link_id = l.id) + 1 AS round
                FROM work_repository_links l JOIN engineer_assignments ea ON ea.id = l.assignment_id
                JOIN users u ON u.id = ea.user_id AND u.suspended_at IS NULL
                WHERE l.id = ?""", PeerReviewService::openLink, linkId);
        OpenLink link = rows.isEmpty() ? null : rows.get(0);
        // Your own work, unrequested work and finished work all look like a missing page.
        if (link == null || link.authorId().equals(userId) || !link.requested() || !isOpen(link.state()) || !hasPullRequest(linkId)) {
            throw notFound();
        }
        return link;
    }

    private void requireRoom(OpenLink link) {
        long soFar = count("SELECT count(*) FROM peer_reviews WHERE work_repository_link_id = ? AND iteration_number = ?",
                link.linkId(), link.round());
        if (soFar >= MAX_REVIEWS_PER_ROUND) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "This pull request already has " + MAX_REVIEWS_PER_ROUND + " peer reviews. Pick another one from the list.");
        }
    }

    private OpenLink linkOfAssignment(UUID assignmentId) {
        List<OpenLink> rows = jdbc.query("""
                SELECT l.id, ea.user_id, ea.work_assignment_id, l.peer_review_requested_at IS NOT NULL AS requested, l.work_state,
                       (SELECT count(*) FROM engineering_reviews r WHERE r.work_repository_link_id = l.id) + 1 AS round
                FROM work_repository_links l JOIN engineer_assignments ea ON ea.id = l.assignment_id
                WHERE l.assignment_id = ?""", PeerReviewService::openLink, assignmentId);
        return rows.isEmpty() ? null : rows.get(0);
    }

    private OpenLink ownLink(UUID userId, UUID assignmentId) {
        OpenLink link = linkOfAssignment(assignmentId);
        if (!userId.equals(ownerOf(assignmentId))) throw notFound();
        if (link == null) throw new ResponseStatusException(HttpStatus.CONFLICT, "Connect a repository and submit your pull request first.");
        return link;
    }

    private UUID ownerOf(UUID assignmentId) {
        List<UUID> rows = jdbc.queryForList("SELECT user_id FROM engineer_assignments WHERE id = ?", UUID.class, assignmentId);
        if (rows.isEmpty()) throw notFound();
        return rows.get(0);
    }

    private void requireOwnerOrReviewer(UUID userId, UUID ownerId) {
        if (userId.equals(ownerId)) return;
        String role = jdbc.queryForObject("SELECT role FROM users WHERE id = ?", String.class, userId);
        if (!REVIEWER_ROLES.contains(role)) throw notFound();
    }

    private List<PeerReview> reviewsOf(UUID linkId, String filter, Object... args) {
        Object[] params = new Object[args.length + 1];
        params[0] = linkId;
        System.arraycopy(args, 0, params, 1, args.length);
        return jdbc.query("""
                SELECT p.id, p.iteration_number, p.summary, p.strengths, p.suggestions, p.questions, p.file_comments::text AS file_comments,
                       p.helpful, p.created_at, u.first_name, u.last_name
                FROM peer_reviews p JOIN users u ON u.id = p.reviewer_id
                WHERE p.work_repository_link_id = ?""" + " " + filter,
                (rs, i) -> new PeerReview(rs.getObject("id", UUID.class), shortName(rs.getString("first_name"), rs.getString("last_name")),
                        rs.getInt("iteration_number"), rs.getString("summary"), rs.getString("strengths"), rs.getString("suggestions"),
                        rs.getString("questions"), fromJson(rs.getString("file_comments")), (Boolean) rs.getObject("helpful"),
                        rs.getObject("created_at", LocalDateTime.class)),
                params);
    }

    private static OpenLink openLink(java.sql.ResultSet rs, int i) throws java.sql.SQLException {
        return new OpenLink(rs.getObject("id", UUID.class), rs.getObject("user_id", UUID.class), rs.getObject("work_assignment_id", UUID.class),
                rs.getInt("round"), rs.getBoolean("requested"), rs.getString("work_state"));
    }

    private boolean hasPullRequest(UUID linkId) {
        return count("SELECT count(*) FROM github_pull_requests WHERE work_repository_link_id = ?", linkId) > 0;
    }

    private static boolean isOpen(String state) {
        return OPEN_STATES.contains("'" + state + "'");
    }

    private List<FileComment> fileComments(List<FileComment> raw) {
        if (raw == null) return List.of();
        List<FileComment> out = new ArrayList<>();
        for (FileComment c : raw) {
            if (c == null || c.comment() == null || c.comment().isBlank()) continue;
            if (c.path() == null || c.path().isBlank() || c.path().length() > 300) throw bad("A line comment is missing its file.");
            if (c.line() != null && c.line() < 1) throw bad("A line comment points at an invalid line.");
            if (c.comment().strip().length() > MAX_FILE_COMMENT) {
                throw bad("Keep each line comment under " + MAX_FILE_COMMENT + " characters.");
            }
            out.add(new FileComment(c.path().strip(), c.line(), c.comment().strip()));
        }
        if (out.size() > MAX_FILE_COMMENTS) throw bad("Keep it to " + MAX_FILE_COMMENTS + " line comments or fewer.");
        return out;
    }

    private String toJson(List<FileComment> comments) {
        try {
            return json.writeValueAsString(comments);
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    private List<FileComment> fromJson(String value) {
        if (value == null || value.isBlank()) return List.of();
        try {
            return json.readValue(value, new TypeReference<List<FileComment>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private String displayName(UUID userId) {
        Map<String, Object> u = jdbc.queryForMap("SELECT first_name, last_name FROM users WHERE id = ?", userId);
        return shortName((String) u.get("first_name"), (String) u.get("last_name"));
    }

    /** "Ada O." — peers see each other's first name and initial, never an email address. */
    static String shortName(String first, String last) {
        String f = first == null ? "" : first.strip();
        String l = last == null ? "" : last.strip();
        if (f.isEmpty()) return "An Orvix engineer";
        return l.isEmpty() ? f : f + " " + l.charAt(0) + ".";
    }

    private static String text(String value, String label) {
        if (value == null || value.isBlank()) return null;
        String v = value.strip();
        if (v.length() > MAX_TEXT) throw bad(label + " is too long. Keep it under " + MAX_TEXT + " characters.");
        return v;
    }

    private long count(String sql, Object... args) {
        Long n = jdbc.queryForObject(sql, Long.class, args);
        return n == null ? 0 : n;
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }

    private static ResponseStatusException notFound() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "This pull request isn't open for peer review.");
    }
}

package com.orvix.api.today;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.decision.entity.ArchitectureDecision;
import com.orvix.api.decision.entity.DecisionReview;
import com.orvix.api.decision.entity.DecisionStatus;
import com.orvix.api.decision.repository.ArchitectureDecisionRepository;
import com.orvix.api.decision.repository.DecisionReviewRepository;
import com.orvix.api.engineering.review.entity.EngineeringReview;
import com.orvix.api.engineering.review.repository.EngineeringReviewRepository;
import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.repository.SubmissionRepository;
import com.orvix.api.github.entity.WorkRepositoryLink;
import com.orvix.api.github.entity.WorkState;
import com.orvix.api.github.repository.WorkRepositoryLinkRepository;
import com.orvix.api.incident.entity.Incident;
import com.orvix.api.incident.entity.IncidentStatus;
import com.orvix.api.incident.repository.IncidentRepository;
import com.orvix.api.incident.repository.IncidentScenarioRepository;
import com.orvix.api.review.entity.Review;
import com.orvix.api.review.repository.ReviewRepository;
import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.assignment.service.NextTicketService;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import com.orvix.api.today.TodayResponse.InReviewItem;
import com.orvix.api.today.TodayResponse.LatestFeedback;
import com.orvix.api.today.TodayResponse.NextAction;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;

/**
 * Builds the engineer's "Today" view from existing data: one next action, work waiting on a
 * reviewer, and the latest feedback reduced to one improvement. Read-only; owns no state.
 */
@Service
public class TodayService {

    private static final Set<WorkState> IN_REVIEW = EnumSet.of(WorkState.PR_SUBMITTED, WorkState.UNDER_REVIEW, WorkState.UPDATED);
    private static final Set<WorkState> DONE = EnumSet.of(WorkState.APPROVED, WorkState.COMPLETED);

    private final IncidentRepository incidentRepository;
    private final IncidentScenarioRepository incidentScenarioRepository;
    private final EngineerAssignmentRepository engineerAssignmentRepository;
    private final WorkAssignmentRepository workAssignmentRepository;
    private final WorkRepositoryLinkRepository linkRepository;
    private final EngineeringReviewRepository engineeringReviewRepository;
    private final ExperienceRepository experienceRepository;
    private final SubmissionRepository submissionRepository;
    private final ReviewRepository reviewRepository;
    private final ArchitectureDecisionRepository decisionRepository;
    private final DecisionReviewRepository decisionReviewRepository;
    private final ObjectMapper objectMapper;

    private final NextTicketService nextTicketService;

    public TodayService(IncidentRepository incidentRepository,
                        IncidentScenarioRepository incidentScenarioRepository,
                        EngineerAssignmentRepository engineerAssignmentRepository,
                        WorkAssignmentRepository workAssignmentRepository,
                        WorkRepositoryLinkRepository linkRepository,
                        EngineeringReviewRepository engineeringReviewRepository,
                        ExperienceRepository experienceRepository,
                        SubmissionRepository submissionRepository,
                        ReviewRepository reviewRepository,
                        ArchitectureDecisionRepository decisionRepository,
                        DecisionReviewRepository decisionReviewRepository,
                        ObjectMapper objectMapper,
                        NextTicketService nextTicketService) {
        this.incidentRepository = incidentRepository;
        this.incidentScenarioRepository = incidentScenarioRepository;
        this.engineerAssignmentRepository = engineerAssignmentRepository;
        this.workAssignmentRepository = workAssignmentRepository;
        this.linkRepository = linkRepository;
        this.engineeringReviewRepository = engineeringReviewRepository;
        this.experienceRepository = experienceRepository;
        this.submissionRepository = submissionRepository;
        this.reviewRepository = reviewRepository;
        this.decisionRepository = decisionRepository;
        this.decisionReviewRepository = decisionReviewRepository;
        this.nextTicketService = nextTicketService;
        this.objectMapper = objectMapper;
    }

    @Transactional(readOnly = true)
    public TodayResponse getToday(UUID userId) {
        Optional<EngineerAssignment> assignment = engineerAssignmentRepository.findActiveByUserId(userId);
        Optional<WorkRepositoryLink> link = assignment.flatMap(a -> linkRepository.findByAssignmentId(a.getId()));
        String assignmentTitle = assignment
                .flatMap(a -> Optional.ofNullable(a.getWorkAssignmentId()))
                .flatMap(workAssignmentRepository::findById)
                .map(WorkAssignment::getTitle)
                .orElse("Your assignment");

        List<Submission> submissions = submissionRepository.findByUserId(userId);
        Map<UUID, Review> reviewBySubmission = submissions.isEmpty() ? Map.of()
                : reviewRepository.findBySubmissionIdIn(submissions.stream().map(Submission::getId).toList()).stream()
                        .collect(Collectors.toMap(Review::getSubmissionId, Function.identity(), (a, b) -> a));
        Map<UUID, String> experienceTitles = experienceRepository.findAll().stream()
                .collect(Collectors.toMap(Experience::getId, Experience::getTitle));
        List<ArchitectureDecision> decisions = decisionRepository.findByUserIdOrderBySubmittedAtDesc(userId);

        return new TodayResponse(
                nextAction(userId, assignment, link, assignmentTitle, submissions),
                inReview(link, assignmentTitle, submissions, reviewBySubmission, experienceTitles, decisions),
                latestFeedback(link, assignmentTitle, submissions, reviewBySubmission, experienceTitles, decisions)
        );
    }

    private NextAction nextAction(UUID userId, Optional<EngineerAssignment> assignment, Optional<WorkRepositoryLink> link,
                                  String assignmentTitle, List<Submission> submissions) {
        // 1. An incident already in progress: production is (simulated to be) on fire.
        Optional<Incident> openIncident = incidentRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .filter(i -> i.getStatus() != IncidentStatus.RESOLVED && i.getStatus() != IncidentStatus.POSTMORTEM)
                .findFirst();
        if (openIncident.isPresent()) {
            Incident incident = openIncident.get();
            String title = incidentScenarioRepository.findById(incident.getScenarioId())
                    .map(s -> s.getTitle()).orElse("Production incident");
            return new NextAction("INCIDENT", title, incident.getSymptoms(), "/incidents/" + incident.getId(), "Continue investigation");
        }

        // 2–3. The current assignment: revision first, then work in progress. Work in review is not an action.
        if (assignment.isPresent()) {
            WorkState state = link.map(WorkRepositoryLink::getWorkState).orElse(WorkState.ASSIGNED);
            if (state == WorkState.CHANGES_REQUESTED) {
                return new NextAction("REVISION", assignmentTitle, "Your reviewer requested changes. Address them and push an update.",
                        "/journey/workspace/pull-request", "Address the review");
            }
            if (state == WorkState.ASSIGNED) {
                // Not opened yet: for a new engineer this is the ticket onboarding just matched them with.
                return new NextAction("ASSIGNMENT", assignmentTitle, "Your sprint ticket is ready. Read the brief, then start work in your workspace.",
                        "/journey/workspace", "Start ticket");
            }
            if (!IN_REVIEW.contains(state) && !DONE.contains(state)) {
                return new NextAction("ASSIGNMENT", assignmentTitle, "Pick up where you left off on your sprint ticket.",
                        "/journey/workspace", "Continue assignment");
            }
        }

        // 3b. Ticket finished (or none yet): the next ticket at the engineer's company.
        Optional<WorkAssignment> nextTicket = nextTicketService.preview(userId);
        if (nextTicket.isPresent()) {
            return new NextAction("NEXT_TICKET", nextTicket.get().getTitle(),
                    "Your last ticket is done. Your next sprint ticket is ready to start in your workspace.",
                    "/journey/workspace", "Start next ticket");
        }

        // 4. The first scenario without a submission.
        Set<UUID> submitted = submissions.stream().map(Submission::getExperienceId).collect(Collectors.toSet());
        return experienceRepository.findByPublicationInOrderByCreatedAtAsc(List.of("PUBLISHED")).stream()
                .sorted(Comparator.comparing(Experience::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .filter(e -> !submitted.contains(e.getId()))
                .findFirst()
                .map(e -> new NextAction("SCENARIO", e.getTitle(), "Read the brief, make your decisions and submit your reasoning for review.",
                        "/experiences/" + e.getId(), "Start scenario"))
                .orElse(null);
    }

    private List<InReviewItem> inReview(Optional<WorkRepositoryLink> link, String assignmentTitle, List<Submission> submissions,
                                        Map<UUID, Review> reviewBySubmission, Map<UUID, String> experienceTitles,
                                        List<ArchitectureDecision> decisions) {
        List<InReviewItem> items = new ArrayList<>();
        link.filter(l -> IN_REVIEW.contains(l.getWorkState()))
                .ifPresent(l -> items.add(new InReviewItem("PULL_REQUEST", assignmentTitle, l.getUpdatedAt(), "/journey/workspace/pull-request")));
        decisions.stream()
                .filter(d -> d.getStatus() == DecisionStatus.UNDER_REVIEW)
                .forEach(d -> items.add(new InReviewItem("DECISION", d.getTitle(),
                        d.getUpdatedAt() != null ? d.getUpdatedAt() : d.getSubmittedAt(), "/decisions/" + d.getScenarioId())));
        submissions.stream()
                .filter(s -> !reviewBySubmission.containsKey(s.getId()))
                .forEach(s -> items.add(new InReviewItem("SUBMISSION", experienceTitles.getOrDefault(s.getExperienceId(), "Scenario submission"),
                        toOffset(s.getCreatedAt()), "/experiences/" + s.getExperienceId())));
        items.sort(Comparator.comparing(InReviewItem::since, Comparator.nullsLast(Comparator.reverseOrder())));
        return items;
    }

    private LatestFeedback latestFeedback(Optional<WorkRepositoryLink> link, String assignmentTitle, List<Submission> submissions,
                                          Map<UUID, Review> reviewBySubmission, Map<UUID, String> experienceTitles,
                                          List<ArchitectureDecision> decisions) {
        List<LatestFeedback> candidates = new ArrayList<>();

        link.flatMap(l -> engineeringReviewRepository.findFirstByWorkRepositoryLinkIdOrderByIterationNumberDesc(l.getId()))
                .ifPresent(r -> candidates.add(new LatestFeedback("PULL_REQUEST", assignmentTitle, humanize(r.getDecision().name()),
                        improvementFrom(r), r.getCreatedAt(), "/journey/workspace/pull-request")));

        for (Submission s : submissions) {
            Review r = reviewBySubmission.get(s.getId());
            if (r != null) {
                candidates.add(new LatestFeedback("SUBMISSION", experienceTitles.getOrDefault(s.getExperienceId(), "Scenario submission"),
                        "Feedback received", excerpt(r.getFeedback()), toOffset(r.getCreatedAt()), "/reviews"));
            }
        }

        for (ArchitectureDecision d : decisions) {
            List<DecisionReview> reviews = decisionReviewRepository.findByDecisionIdOrderByCreatedAtAsc(d.getId());
            if (!reviews.isEmpty()) {
                DecisionReview r = reviews.get(reviews.size() - 1);
                candidates.add(new LatestFeedback("DECISION", d.getTitle(), humanize(r.getOutcome().name()),
                        excerpt(r.getComment()), r.getCreatedAt(), "/decisions/" + d.getScenarioId()));
            }
        }

        return candidates.stream()
                .max(Comparator.comparing(LatestFeedback::reviewedAt, Comparator.nullsFirst(Comparator.naturalOrder())))
                .orElse(null);
    }

    /** The first required change, else the first concern, else the overall assessment. */
    private String improvementFrom(EngineeringReview review) {
        for (String json : new String[]{review.getRequiredChanges(), review.getConcerns(), review.getSuggestions()}) {
            String first = firstOf(json);
            if (first != null) return first;
        }
        return firstSentence(review.getOverallAssessment());
    }

    private String firstOf(String jsonArray) {
        if (jsonArray == null || jsonArray.isBlank()) return null;
        try {
            List<Object> items = objectMapper.readValue(jsonArray, new TypeReference<>() {});
            for (Object item : items) {
                String text;
                if (item instanceof Map<?, ?> m) {
                    Object value = m.get("text") != null ? m.get("text")
                            : m.get("description") != null ? m.get("description")
                            : m.values().stream().findFirst().map(v -> (Object) v).orElse("");
                    text = String.valueOf(value);
                } else {
                    text = String.valueOf(item);
                }
                if (!text.isBlank()) return text.trim();
            }
        } catch (Exception ignored) {
            // Not JSON: treat the raw value as the point.
            return jsonArray.trim();
        }
        return null;
    }

    /**
     * Free-text feedback, shortened at a word boundary. The first sentence is often praise
     * ("Good instinct on the queue."), so show the feedback itself rather than guess.
     */
    private static String excerpt(String text) {
        if (text == null || text.isBlank()) return null;
        String trimmed = text.trim().replaceAll("\\s+", " ");
        if (trimmed.length() <= 280) return trimmed;
        int cut = trimmed.lastIndexOf(' ', 277);
        return trimmed.substring(0, cut > 200 ? cut : 277) + "…";
    }

    private static String firstSentence(String text) {
        if (text == null || text.isBlank()) return null;
        String trimmed = text.trim();
        int end = trimmed.indexOf(". ");
        String sentence = end > 0 ? trimmed.substring(0, end + 1) : trimmed;
        return sentence.length() > 220 ? sentence.substring(0, 217) + "…" : sentence;
    }

    private static String humanize(String enumName) {
        String text = enumName.replace('_', ' ').toLowerCase();
        return Character.toUpperCase(text.charAt(0)) + text.substring(1);
    }

    /** Legacy tables store LocalDateTime.now() in the server's zone; convert with that same zone. */
    private static OffsetDateTime toOffset(java.time.LocalDateTime t) {
        return t == null ? null : t.atZone(ZoneId.systemDefault()).toOffsetDateTime();
    }
}

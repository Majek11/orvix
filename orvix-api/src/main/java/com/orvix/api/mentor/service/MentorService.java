package com.orvix.api.mentor.service;

import com.orvix.api.incident.entity.Incident;
import com.orvix.api.incident.repository.IncidentRepository;
import com.orvix.api.mentor.dto.*;
import com.orvix.api.mentor.entity.MentorMessage;
import com.orvix.api.mentor.entity.MentorMode;
import com.orvix.api.mentor.entity.MentorResponseType;
import com.orvix.api.mentor.entity.MentorSession;
import com.orvix.api.mentor.entity.MentorUsage;
import com.orvix.api.mentor.provider.CompletionRequest;
import com.orvix.api.mentor.provider.CompletionRequest.Role;
import com.orvix.api.mentor.provider.CompletionRequest.Turn;
import com.orvix.api.mentor.provider.CompletionResponse;
import com.orvix.api.mentor.provider.EngineeringIntelligenceProvider;
import com.orvix.api.mentor.provider.MentorUnavailableException;
import com.orvix.api.mentor.repository.MentorMessageRepository;
import com.orvix.api.mentor.repository.MentorSessionRepository;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.simulation.repository.entity.Repository;
import com.orvix.api.simulation.repository.repository.RepositoryRepository;
import com.orvix.api.simulation.sprint.entity.Sprint;
import com.orvix.api.simulation.sprint.repository.SprintRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.service.WorkAssignmentService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

/**
 * The AI mentor's conversations.
 *
 * <p>A model reply can take many seconds, so it is never requested inside a database transaction
 * (that would hold one of the pool's few connections for the whole call): the engineer's message is
 * saved first, the model is called with no transaction open, then the reply and its usage are saved.
 */
@Service
public class MentorService {

    static final int MAX_MESSAGE_CHARS = 4000;
    static final int MAX_HINTS = 3;
    static final int MAX_INCIDENT_HISTORY_TURNS = 20;

    private final MentorSessionRepository sessionRepository;
    private final MentorMessageRepository messageRepository;
    private final WorkAssignmentService workAssignmentService;
    private final SprintRepository sprintRepository;
    private final TeamRepository teamRepository;
    private final RepositoryRepository repositoryRepository;
    private final IncidentRepository incidentRepository;
    private final EngineerAssignmentRepository engineerAssignmentRepository;
    private final ContextBuilderService contextBuilderService;
    private final EngineeringIntelligenceProvider intelligenceProvider;
    private final SecretFilteringService secretFilteringService;
    private final MentorRateLimiterService rateLimiterService;
    private final MentorUsageService usageService;
    private final TransactionTemplate tx;

    public MentorService(MentorSessionRepository sessionRepository,
                         MentorMessageRepository messageRepository,
                         WorkAssignmentService workAssignmentService,
                         SprintRepository sprintRepository,
                         TeamRepository teamRepository,
                         RepositoryRepository repositoryRepository,
                         IncidentRepository incidentRepository,
                         EngineerAssignmentRepository engineerAssignmentRepository,
                         ContextBuilderService contextBuilderService,
                         EngineeringIntelligenceProvider intelligenceProvider,
                         SecretFilteringService secretFilteringService,
                         MentorRateLimiterService rateLimiterService,
                         MentorUsageService usageService,
                         PlatformTransactionManager transactionManager) {
        this.sessionRepository = sessionRepository;
        this.messageRepository = messageRepository;
        this.workAssignmentService = workAssignmentService;
        this.sprintRepository = sprintRepository;
        this.teamRepository = teamRepository;
        this.repositoryRepository = repositoryRepository;
        this.incidentRepository = incidentRepository;
        this.engineerAssignmentRepository = engineerAssignmentRepository;
        this.contextBuilderService = contextBuilderService;
        this.intelligenceProvider = intelligenceProvider;
        this.secretFilteringService = secretFilteringService;
        this.rateLimiterService = rateLimiterService;
        this.usageService = usageService;
        this.tx = new TransactionTemplate(transactionManager);
    }

    public MentorSessionResponse createOrGetSession(UUID userId, UUID requestedAssignmentId, MentorMode mode) {
        UUID assignmentId = workAssignmentId(userId, requestedAssignmentId);
        MentorMode sessionMode = mode != null ? mode : MentorMode.BEFORE_WORK;

        var existingOpt = sessionRepository.findByUserIdAndAssignmentIdAndMode(userId, assignmentId, sessionMode);
        if (existingOpt.isPresent()) {
            return toResponse(existingOpt.get());
        }

        WorkAssignment work = workAssignmentService.getWorkAssignment(assignmentId);
        if (work == null) {
            throw new IllegalArgumentException("Assignment not found: " + assignmentId);
        }
        Sprint sprint = sprintRepository.findById(work.getSprintId())
                .orElseThrow(() -> new IllegalArgumentException("Sprint not found for assignment"));
        Team team = teamRepository.findById(sprint.getTeamId())
                .orElseThrow(() -> new IllegalArgumentException("Team not found for sprint"));
        UUID productId = null;
        if (work.getRepositoryId() != null) {
            productId = repositoryRepository.findById(work.getRepositoryId()).map(Repository::getProductId).orElse(null);
        }

        requireAvailable();
        checkLimits(userId);
        MentorSession session = new MentorSession(UUID.randomUUID(), userId, assignmentId, team.getCompanyId(), productId, sessionMode);
        CompletionResponse greeting = ask(contextBuilderService.buildCompletionRequest(session, List.of(), null));

        MentorMessage first = new MentorMessage(UUID.randomUUID(), session.getId(), "MENTOR",
                parseResponseType(greeting.responseType(), MentorResponseType.QUESTION), greeting.content(), null);
        tx.executeWithoutResult(status -> {
            sessionRepository.save(session);
            messageRepository.save(first);
            usageService.record(userId, session.getId(), MentorUsage.Kind.SESSION_OPEN, intelligenceProvider.providerName(), greeting.usage());
        });
        return MentorSessionResponse.fromEntity(session, List.of(MentorMessageDTO.fromEntity(first)));
    }

    public MentorSessionResponse sendMessage(UUID userId, UUID sessionId, String content) {
        MentorSession session = ownedSession(userId, sessionId);
        if (content == null || content.isBlank()) {
            throw new IllegalArgumentException("Message is empty.");
        }
        if (content.length() > MAX_MESSAGE_CHARS) {
            throw new IllegalArgumentException("Message is too long (max " + MAX_MESSAGE_CHARS + " characters).");
        }
        rateLimiterService.validateSessionMessageCount(messageRepository.countBySessionId(sessionId));
        requireAvailable();
        checkLimits(userId);

        MentorMessage engineerMsg = new MentorMessage(UUID.randomUUID(), sessionId, "ENGINEER", null,
                secretFilteringService.sanitize(content), null);
        messageRepository.save(engineerMsg);

        List<MentorMessage> history = messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId);
        CompletionResponse reply = ask(contextBuilderService.buildCompletionRequest(session, history, null));

        MentorMessage mentorMsg = new MentorMessage(UUID.randomUUID(), sessionId, "MENTOR",
                parseResponseType(reply.responseType(), MentorResponseType.QUESTION), reply.content(), null);
        tx.executeWithoutResult(status -> {
            messageRepository.save(mentorMsg);
            session.setUpdatedAt(LocalDateTime.now());
            sessionRepository.save(session);
            usageService.record(userId, sessionId, MentorUsage.Kind.MESSAGE, intelligenceProvider.providerName(), reply.usage());
        });
        return toResponse(session);
    }

    public MentorHintResponse requestNextHint(UUID userId, UUID sessionId) {
        MentorSession session = ownedSession(userId, sessionId);
        if (session.getCurrentHintLevel() >= MAX_HINTS) {
            throw new IllegalArgumentException("You've used all " + MAX_HINTS + " hints for this session.");
        }
        rateLimiterService.validateSessionMessageCount(messageRepository.countBySessionId(sessionId));
        requireAvailable();
        checkLimits(userId);

        int nextHintLevel = session.getCurrentHintLevel() + 1;
        List<MentorMessage> history = messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId);
        CompletionResponse hint = ask(contextBuilderService.buildCompletionRequest(
                session, history, ContextBuilderService.hintRequest(nextHintLevel)));

        MentorMessage hintMsg = new MentorMessage(UUID.randomUUID(), sessionId, "MENTOR",
                MentorResponseType.HINT, hint.content(), nextHintLevel);
        tx.executeWithoutResult(status -> {
            session.setCurrentHintLevel(nextHintLevel);
            session.setUpdatedAt(LocalDateTime.now());
            sessionRepository.save(session);
            messageRepository.save(hintMsg);
            usageService.record(userId, sessionId, MentorUsage.Kind.HINT, intelligenceProvider.providerName(), hint.usage());
        });
        return new MentorHintResponse(nextHintLevel, MentorMessageDTO.fromEntity(hintMsg));
    }

    /**
     * A question about one of the engineer's incidents. The incident page keeps the conversation and
     * sends it back with each question (only the engineer's own conversation, capped).
     */
    public IncidentMentorResponse askAboutIncident(UUID userId, UUID incidentId, IncidentMentorRequest request) {
        Incident incident = incidentRepository.findById(incidentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Incident not found."));
        if (!incident.getUserId().equals(userId)) {
            throw new AccessDeniedException("Unauthorized access to incident");
        }
        String question = request.prompt();
        if (question == null || question.isBlank()) {
            throw new IllegalArgumentException("Question is empty.");
        }
        if (question.length() > MAX_MESSAGE_CHARS) {
            throw new IllegalArgumentException("Question is too long (max " + MAX_MESSAGE_CHARS + " characters).");
        }
        List<IncidentMentorRequest.Message> raw = request.history() == null ? List.of() : request.history();
        List<Turn> history = raw.stream()
                .skip(Math.max(0, raw.size() - MAX_INCIDENT_HISTORY_TURNS))
                .filter(m -> m.text() != null && !m.text().isBlank())
                .map(m -> new Turn("mentor".equals(m.role()) ? Role.MENTOR : Role.ENGINEER,
                        m.text().length() > MAX_MESSAGE_CHARS ? m.text().substring(0, MAX_MESSAGE_CHARS) : m.text()))
                .toList();
        requireAvailable();
        checkLimits(userId);

        CompletionResponse reply = ask(contextBuilderService.buildIncidentRequest(incident, history, question));
        usageService.record(userId, null, MentorUsage.Kind.INCIDENT, intelligenceProvider.providerName(), reply.usage());
        return new IncidentMentorResponse(reply.content(), parseResponseType(reply.responseType(), MentorResponseType.QUESTION));
    }

    public MentorQuotaResponse quota(UUID userId) {
        MentorUsageService.Quota q = usageService.quota(userId);
        return new MentorQuotaResponse(intelligenceProvider.isAvailable(), q.used(), q.unlimited() ? null : q.limit(), q.resetsAt());
    }

    @Transactional(readOnly = true)
    public MentorSessionResponse getSession(UUID userId, UUID sessionId) {
        return toResponse(ownedSession(userId, sessionId));
    }

    @Transactional(readOnly = true)
    public List<MentorSessionResponse> getAssignmentSessions(UUID userId, UUID assignmentId) {
        return sessionRepository.findByUserIdAndAssignmentIdOrderByCreatedAtDesc(userId, workAssignmentId(userId, assignmentId)).stream()
                .map(this::toResponse)
                .toList();
    }

    /**
     * Sessions are keyed by the shared work assignment. The workspace knows the engineer's own
     * assignment (engineer_assignments) instead, so accept that too, but only the caller's own. A ticket
     * the engineer was never given (a draft, another company's, a Pro-only one) is refused like a missing one.
     */
    private UUID workAssignmentId(UUID userId, UUID assignmentId) {
        UUID ticketId = engineerAssignmentRepository.findById(assignmentId)
                .filter(ea -> ea.getUserId().equals(userId) && ea.getWorkAssignmentId() != null)
                .map(ea -> ea.getWorkAssignmentId())
                .orElse(assignmentId);
        if (!engineerAssignmentRepository.existsByUserIdAndWorkAssignmentId(userId, ticketId)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Assignment not found.");
        }
        return ticketId;
    }

    private CompletionResponse ask(CompletionRequest request) {
        try {
            return intelligenceProvider.generateCompletion(request);
        } catch (MentorUnavailableException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage(), e);
        }
    }

    private void requireAvailable() {
        if (!intelligenceProvider.isAvailable()) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "The AI mentor isn't switched on yet.");
        }
    }

    private void checkLimits(UUID userId) {
        usageService.checkQuota(userId);
        rateLimiterService.checkRateLimit(userId);
    }

    private MentorSession ownedSession(UUID userId, UUID sessionId) {
        MentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor session not found: " + sessionId));
        if (!session.getUserId().equals(userId)) {
            throw new AccessDeniedException("Unauthorized access to mentor session");
        }
        return session;
    }

    private MentorSessionResponse toResponse(MentorSession session) {
        List<MentorMessageDTO> messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId())
                .stream().map(MentorMessageDTO::fromEntity).toList();
        return MentorSessionResponse.fromEntity(session, messages);
    }

    private MentorResponseType parseResponseType(String rawType, MentorResponseType fallback) {
        if (rawType == null) return fallback;
        try {
            return MentorResponseType.valueOf(rawType.toUpperCase());
        } catch (Exception e) {
            return fallback;
        }
    }
}

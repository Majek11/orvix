package com.orvix.api.mentor.service;

import com.orvix.api.mentor.dto.*;
import com.orvix.api.mentor.entity.MentorMessage;
import com.orvix.api.mentor.entity.MentorMode;
import com.orvix.api.mentor.entity.MentorResponseType;
import com.orvix.api.mentor.entity.MentorSession;
import com.orvix.api.mentor.provider.CompletionRequest;
import com.orvix.api.mentor.provider.CompletionResponse;
import com.orvix.api.mentor.provider.EngineeringIntelligenceProvider;
import com.orvix.api.mentor.repository.MentorMessageRepository;
import com.orvix.api.mentor.repository.MentorSessionRepository;
import com.orvix.api.simulation.company.repository.CompanyRepository;
import com.orvix.api.simulation.product.entity.Product;
import com.orvix.api.simulation.product.repository.ProductRepository;
import com.orvix.api.simulation.repository.entity.Repository;
import com.orvix.api.simulation.repository.repository.RepositoryRepository;
import com.orvix.api.simulation.sprint.entity.Sprint;
import com.orvix.api.simulation.sprint.repository.SprintRepository;
import com.orvix.api.simulation.team.entity.Team;
import com.orvix.api.simulation.team.repository.TeamRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.service.WorkAssignmentService;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class MentorService {

    private final MentorSessionRepository sessionRepository;
    private final MentorMessageRepository messageRepository;
    private final WorkAssignmentService workAssignmentService;
    private final SprintRepository sprintRepository;
    private final TeamRepository teamRepository;
    private final CompanyRepository companyRepository;
    private final RepositoryRepository repositoryRepository;
    private final ProductRepository productRepository;
    private final ContextBuilderService contextBuilderService;
    private final EngineeringIntelligenceProvider intelligenceProvider;
    private final SecretFilteringService secretFilteringService;
    private final MentorRateLimiterService rateLimiterService;

    public MentorService(MentorSessionRepository sessionRepository,
                         MentorMessageRepository messageRepository,
                         WorkAssignmentService workAssignmentService,
                         SprintRepository sprintRepository,
                         TeamRepository teamRepository,
                         CompanyRepository companyRepository,
                         RepositoryRepository repositoryRepository,
                         ProductRepository productRepository,
                         ContextBuilderService contextBuilderService,
                         EngineeringIntelligenceProvider intelligenceProvider,
                         SecretFilteringService secretFilteringService,
                         MentorRateLimiterService rateLimiterService) {
        this.sessionRepository = sessionRepository;
        this.messageRepository = messageRepository;
        this.workAssignmentService = workAssignmentService;
        this.sprintRepository = sprintRepository;
        this.teamRepository = teamRepository;
        this.companyRepository = companyRepository;
        this.repositoryRepository = repositoryRepository;
        this.productRepository = productRepository;
        this.contextBuilderService = contextBuilderService;
        this.intelligenceProvider = intelligenceProvider;
        this.secretFilteringService = secretFilteringService;
        this.rateLimiterService = rateLimiterService;
    }

    @Transactional
    public MentorSessionResponse createOrGetSession(UUID userId, UUID assignmentId, MentorMode mode) {
        MentorMode sessionMode = mode != null ? mode : MentorMode.BEFORE_WORK;

        var existingOpt = sessionRepository.findByUserIdAndAssignmentIdAndMode(userId, assignmentId, sessionMode);
        if (existingOpt.isPresent()) {
            MentorSession session = existingOpt.get();
            List<MentorMessageDTO> messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(session.getId())
                    .stream().map(MentorMessageDTO::fromEntity).toList();
            return MentorSessionResponse.fromEntity(session, messages);
        }

        // Lookup context IDs
        WorkAssignment work = workAssignmentService.getWorkAssignment(assignmentId);
        if (work == null) {
            throw new IllegalArgumentException("Assignment not found: " + assignmentId);
        }

        Sprint sprint = sprintRepository.findById(work.getSprintId())
                .orElseThrow(() -> new IllegalArgumentException("Sprint not found for assignment"));
        Team team = teamRepository.findById(sprint.getTeamId())
                .orElseThrow(() -> new IllegalArgumentException("Team not found for sprint"));
        UUID companyId = team.getCompanyId();

        UUID productId = null;
        if (work.getRepositoryId() != null) {
            Repository repo = repositoryRepository.findById(work.getRepositoryId()).orElse(null);
            if (repo != null) {
                productId = repo.getProductId();
            }
        }

        MentorSession session = new MentorSession(UUID.randomUUID(), userId, assignmentId, companyId, productId, sessionMode);
        sessionRepository.save(session);

        // Generate initial mentor greeting & Socratic question
        CompletionRequest completionReq = contextBuilderService.buildCompletionRequest(session, List.of(), null);
        CompletionResponse completionRes = intelligenceProvider.generateCompletion(completionReq);

        MentorResponseType respType = parseResponseType(completionRes.responseType(), MentorResponseType.QUESTION);
        MentorMessage initialMessage = new MentorMessage(
                UUID.randomUUID(),
                session.getId(),
                "MENTOR",
                respType,
                completionRes.content(),
                null
        );
        messageRepository.save(initialMessage);

        return MentorSessionResponse.fromEntity(session, List.of(MentorMessageDTO.fromEntity(initialMessage)));
    }

    @Transactional
    public MentorSessionResponse sendMessage(UUID userId, UUID sessionId, String content) {
        MentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor session not found: " + sessionId));

        if (!session.getUserId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException("Unauthorized access to mentor session");
        }

        long currentCount = messageRepository.countBySessionId(sessionId);
        rateLimiterService.validateSessionMessageCount(currentCount);
        rateLimiterService.checkRateLimit(userId);

        String sanitizedInput = secretFilteringService.sanitize(content);
        MentorMessage engineerMsg = new MentorMessage(
                UUID.randomUUID(),
                sessionId,
                "ENGINEER",
                null,
                sanitizedInput,
                null
        );
        messageRepository.save(engineerMsg);

        List<MentorMessage> recentMessages = messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId);
        CompletionRequest request = contextBuilderService.buildCompletionRequest(session, recentMessages, sanitizedInput);
        CompletionResponse response = intelligenceProvider.generateCompletion(request);

        MentorResponseType respType = parseResponseType(response.responseType(), MentorResponseType.QUESTION);
        MentorMessage mentorMsg = new MentorMessage(
                UUID.randomUUID(),
                sessionId,
                "MENTOR",
                respType,
                response.content(),
                null
        );
        messageRepository.save(mentorMsg);

        session.setUpdatedAt(LocalDateTime.now());
        sessionRepository.save(session);

        List<MentorMessageDTO> allMessages = messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId)
                .stream().map(MentorMessageDTO::fromEntity).toList();
        return MentorSessionResponse.fromEntity(session, allMessages);
    }

    @Transactional
    public MentorHintResponse requestNextHint(UUID userId, UUID sessionId) {
        MentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor session not found: " + sessionId));

        if (!session.getUserId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException("Unauthorized access to mentor session");
        }

        int nextHintLevel = session.getCurrentHintLevel() + 1;
        if (nextHintLevel > 3) {
            nextHintLevel = 3; // Max 3 hints per session
        }
        session.setCurrentHintLevel(nextHintLevel);
        session.setUpdatedAt(LocalDateTime.now());
        sessionRepository.save(session);

        List<MentorMessage> recentMessages = messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId);
        String hintInput = "PROGRESSIVE HINT REQUEST Level " + nextHintLevel;
        CompletionRequest request = contextBuilderService.buildCompletionRequest(session, recentMessages, hintInput);
        CompletionResponse response = intelligenceProvider.generateCompletion(request);

        MentorMessage hintMsg = new MentorMessage(
                UUID.randomUUID(),
                sessionId,
                "MENTOR",
                MentorResponseType.HINT,
                response.content(),
                nextHintLevel
        );
        messageRepository.save(hintMsg);

        return new MentorHintResponse(nextHintLevel, MentorMessageDTO.fromEntity(hintMsg));
    }

    @Transactional(readOnly = true)
    public MentorSessionResponse getSession(UUID userId, UUID sessionId) {
        MentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Mentor session not found: " + sessionId));

        if (!session.getUserId().equals(userId)) {
            throw new org.springframework.security.access.AccessDeniedException("Unauthorized access to mentor session");
        }

        List<MentorMessageDTO> messages = messageRepository.findBySessionIdOrderByCreatedAtAsc(sessionId)
                .stream().map(MentorMessageDTO::fromEntity).toList();
        return MentorSessionResponse.fromEntity(session, messages);
    }

    @Transactional(readOnly = true)
    public List<MentorSessionResponse> getAssignmentSessions(UUID userId, UUID assignmentId) {
        List<MentorSession> sessions = sessionRepository.findByUserIdAndAssignmentIdOrderByCreatedAtDesc(userId, assignmentId);
        return sessions.stream().map(s -> {
            List<MentorMessageDTO> msgs = messageRepository.findBySessionIdOrderByCreatedAtAsc(s.getId())
                    .stream().map(MentorMessageDTO::fromEntity).toList();
            return MentorSessionResponse.fromEntity(s, msgs);
        }).toList();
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

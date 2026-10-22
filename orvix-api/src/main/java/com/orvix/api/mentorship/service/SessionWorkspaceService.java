package com.orvix.api.mentorship.service;

import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.dto.*;
import com.orvix.api.mentorship.entity.*;
import com.orvix.api.mentorship.repository.*;
import com.orvix.api.timeline.service.TimelineService;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

@Service
public class SessionWorkspaceService {

    private final BookedMentorSessionRepository sessionRepository;
    private final HumanMentorProfileRepository mentorProfileRepository;
    private final UserRepository userRepository;
    private final SessionWorkspaceRepository workspaceRepository;
    private final SessionDiscussionPointRepository discussionPointRepository;
    private final SessionTechnicalDecisionRepository decisionRepository;
    private final SessionActionItemRepository actionItemRepository;
    private final SessionMentorPrivateNoteRepository privateNoteRepository;
    private final TimelineService timelineService;

    public SessionWorkspaceService(BookedMentorSessionRepository sessionRepository,
                                   HumanMentorProfileRepository mentorProfileRepository,
                                   UserRepository userRepository,
                                   SessionWorkspaceRepository workspaceRepository,
                                   SessionDiscussionPointRepository discussionPointRepository,
                                   SessionTechnicalDecisionRepository decisionRepository,
                                   SessionActionItemRepository actionItemRepository,
                                   SessionMentorPrivateNoteRepository privateNoteRepository,
                                   TimelineService timelineService) {
        this.sessionRepository = sessionRepository;
        this.mentorProfileRepository = mentorProfileRepository;
        this.userRepository = userRepository;
        this.workspaceRepository = workspaceRepository;
        this.discussionPointRepository = discussionPointRepository;
        this.decisionRepository = decisionRepository;
        this.actionItemRepository = actionItemRepository;
        this.privateNoteRepository = privateNoteRepository;
        this.timelineService = timelineService;
    }

    public record SessionParticipantContext(
            BookedMentorSession session,
            HumanMentorProfile mentorProfile,
            boolean isEngineer,
            boolean isMentor,
            User engineerUser,
            User mentorUser
    ) {}

    public SessionParticipantContext validateParticipantAccess(UUID currentUserId, UUID sessionId) {
        BookedMentorSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mentorship session not found"));

        HumanMentorProfile mentorProfile = mentorProfileRepository.findById(session.getMentorId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Mentor profile not found"));

        boolean isEngineer = currentUserId.equals(session.getEngineerId());
        boolean isMentor = currentUserId.equals(mentorProfile.getUserId());

        if (!isEngineer && !isMentor) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: You are not a participant of this session");
        }

        User engineerUser = userRepository.findById(session.getEngineerId()).orElse(null);
        User mentorUser = userRepository.findById(mentorProfile.getUserId()).orElse(null);

        return new SessionParticipantContext(session, mentorProfile, isEngineer, isMentor, engineerUser, mentorUser);
    }

    private void validateMentorOnly(SessionParticipantContext context) {
        if (!context.isMentor()) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Access denied: Only the assigned mentor can access private mentor notes");
        }
    }

    private void validateAssignee(UUID assigneeId, SessionParticipantContext context) {
        if (assigneeId != null) {
            boolean validEngineer = assigneeId.equals(context.session().getEngineerId());
            boolean validMentor = assigneeId.equals(context.mentorProfile().getUserId());
            if (!validEngineer && !validMentor) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid assignee: User is not a participant of this session");
            }
        }
    }

    public SessionWorkspace getOrCreateWorkspace(UUID sessionId) {
        return workspaceRepository.findBySessionId(sessionId)
                .orElseGet(() -> workspaceRepository.save(new SessionWorkspace(sessionId)));
    }

    private String resolveUserName(User user, String fallback) {
        if (user == null) return fallback;
        if (user.getFirstName() != null && !user.getFirstName().isBlank()) {
            return user.getFirstName() + (user.getLastName() != null ? " " + user.getLastName() : "");
        }
        if (user.getEmail() != null) return user.getEmail().split("@")[0];
        return fallback;
    }

    @Transactional
    public SessionWorkspaceResponse getWorkspace(UUID currentUserId, UUID sessionId) {
        SessionParticipantContext context = validateParticipantAccess(currentUserId, sessionId);
        SessionWorkspace workspace = getOrCreateWorkspace(sessionId);

        List<SessionDiscussionPoint> discussions = discussionPointRepository.findByWorkspaceIdOrderByCreatedAtAsc(workspace.getId());
        List<SessionTechnicalDecision> decisions = decisionRepository.findByWorkspaceIdOrderByCreatedAtAsc(workspace.getId());
        List<SessionActionItem> actionItems = actionItemRepository.findByWorkspaceIdOrderByCreatedAtAsc(workspace.getId());

        List<SessionWorkspaceResponse.DiscussionPointDTO> discussionDTOs = discussions.stream()
                .map(d -> {
                    User creator = userRepository.findById(d.getCreatedBy()).orElse(null);
                    return new SessionWorkspaceResponse.DiscussionPointDTO(
                            d.getId(),
                            d.getContent(),
                            d.getCreatedBy(),
                            resolveUserName(creator, "Participant"),
                            d.getCreatedAt(),
                            d.getUpdatedAt()
                    );
                }).toList();

        List<SessionWorkspaceResponse.TechnicalDecisionDTO> decisionDTOs = decisions.stream()
                .map(d -> {
                    User creator = userRepository.findById(d.getCreatedBy()).orElse(null);
                    return new SessionWorkspaceResponse.TechnicalDecisionDTO(
                            d.getId(),
                            d.getTitle(),
                            d.getDescription(),
                            d.getCreatedBy(),
                            resolveUserName(creator, "Participant"),
                            d.getCreatedAt(),
                            d.getUpdatedAt()
                    );
                }).toList();

        List<SessionWorkspaceResponse.ActionItemDTO> actionDTOs = actionItems.stream()
                .map(a -> {
                    User creator = userRepository.findById(a.getCreatedBy()).orElse(null);
                    User assignee = a.getAssigneeId() != null ? userRepository.findById(a.getAssigneeId()).orElse(null) : null;
                    return new SessionWorkspaceResponse.ActionItemDTO(
                            a.getId(),
                            a.getTitle(),
                            a.getDescription(),
                            a.getAssigneeId(),
                            resolveUserName(assignee, "Unassigned"),
                            a.getStatus(),
                            a.getCreatedBy(),
                            resolveUserName(creator, "Participant"),
                            a.getCompletedAt(),
                            a.getCreatedAt(),
                            a.getUpdatedAt()
                    );
                }).toList();

        SessionWorkspaceResponse.ParticipantInfoDTO engineerInfo = new SessionWorkspaceResponse.ParticipantInfoDTO(
                context.session().getEngineerId(),
                resolveUserName(context.engineerUser(), "Engineer"),
                "ENGINEER"
        );

        SessionWorkspaceResponse.ParticipantInfoDTO mentorInfo = new SessionWorkspaceResponse.ParticipantInfoDTO(
                context.mentorProfile().getUserId(),
                resolveUserName(context.mentorUser(), "Mentor"),
                "MENTOR"
        );

        return new SessionWorkspaceResponse(
                workspace.getId(),
                workspace.getSessionId(),
                workspace.getSharedNotes(),
                workspace.getNextSteps(),
                workspace.getVersion(),
                workspace.getUpdatedAt(),
                discussionDTOs,
                decisionDTOs,
                actionDTOs,
                engineerInfo,
                mentorInfo
        );
    }

    @Transactional
    public SessionWorkspaceResponse updateNotes(UUID currentUserId, UUID sessionId, String sharedNotes) {
        validateParticipantAccess(currentUserId, sessionId);
        SessionWorkspace workspace = getOrCreateWorkspace(sessionId);
        workspace.setSharedNotes(sharedNotes);
        workspaceRepository.save(workspace);

        return getWorkspace(currentUserId, sessionId);
    }

    @Transactional
    public SessionWorkspaceResponse updateNextSteps(UUID currentUserId, UUID sessionId, String nextSteps) {
        validateParticipantAccess(currentUserId, sessionId);
        SessionWorkspace workspace = getOrCreateWorkspace(sessionId);
        workspace.setNextSteps(nextSteps);
        workspaceRepository.save(workspace);

        return getWorkspace(currentUserId, sessionId);
    }

    @Transactional
    public SessionWorkspaceResponse addDiscussionPoint(UUID currentUserId, UUID sessionId, String content) {
        validateParticipantAccess(currentUserId, sessionId);
        SessionWorkspace workspace = getOrCreateWorkspace(sessionId);

        SessionDiscussionPoint point = new SessionDiscussionPoint(workspace.getId(), content, currentUserId);
        discussionPointRepository.save(point);

        return getWorkspace(currentUserId, sessionId);
    }

    @Transactional
    public SessionWorkspaceResponse updateDiscussionPoint(UUID currentUserId, UUID sessionId, UUID pointId, String content) {
        validateParticipantAccess(currentUserId, sessionId);

        SessionDiscussionPoint point = discussionPointRepository.findById(pointId)
                // The item must belong to THIS session's workspace (participant of session A must not edit session B's items).
                .filter(item -> item.getWorkspaceId().equals(getOrCreateWorkspace(sessionId).getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Discussion point not found"));

        point.setContent(content);
        discussionPointRepository.save(point);

        return getWorkspace(currentUserId, sessionId);
    }

    @Transactional
    public SessionWorkspaceResponse deleteDiscussionPoint(UUID currentUserId, UUID sessionId, UUID pointId) {
        validateParticipantAccess(currentUserId, sessionId);

        SessionDiscussionPoint point = discussionPointRepository.findById(pointId)
                // The item must belong to THIS session's workspace (participant of session A must not edit session B's items).
                .filter(item -> item.getWorkspaceId().equals(getOrCreateWorkspace(sessionId).getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Discussion point not found"));

        discussionPointRepository.delete(point);

        return getWorkspace(currentUserId, sessionId);
    }

    @Transactional
    public SessionWorkspaceResponse addTechnicalDecision(UUID currentUserId, UUID sessionId, String title, String description) {
        SessionParticipantContext context = validateParticipantAccess(currentUserId, sessionId);
        SessionWorkspace workspace = getOrCreateWorkspace(sessionId);

        SessionTechnicalDecision decision = new SessionTechnicalDecision(workspace.getId(), title, description, currentUserId);
        decisionRepository.save(decision);

        try {
            timelineService.recordEvent(currentUserId, "SESSION_TECHNICAL_DECISION_RECORDED", sessionId);
        } catch (Exception ignored) {}

        return getWorkspace(currentUserId, sessionId);
    }

    @Transactional
    public SessionWorkspaceResponse updateTechnicalDecision(UUID currentUserId, UUID sessionId, UUID decisionId, String title, String description) {
        validateParticipantAccess(currentUserId, sessionId);

        SessionTechnicalDecision decision = decisionRepository.findById(decisionId)
                // The item must belong to THIS session's workspace (participant of session A must not edit session B's items).
                .filter(item -> item.getWorkspaceId().equals(getOrCreateWorkspace(sessionId).getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Technical decision not found"));

        decision.setTitle(title);
        decision.setDescription(description);
        decisionRepository.save(decision);

        return getWorkspace(currentUserId, sessionId);
    }

    @Transactional
    public SessionWorkspaceResponse deleteTechnicalDecision(UUID currentUserId, UUID sessionId, UUID decisionId) {
        validateParticipantAccess(currentUserId, sessionId);

        SessionTechnicalDecision decision = decisionRepository.findById(decisionId)
                // The item must belong to THIS session's workspace (participant of session A must not edit session B's items).
                .filter(item -> item.getWorkspaceId().equals(getOrCreateWorkspace(sessionId).getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Technical decision not found"));

        decisionRepository.delete(decision);

        return getWorkspace(currentUserId, sessionId);
    }

    @Transactional
    public SessionWorkspaceResponse addActionItem(UUID currentUserId, UUID sessionId, String title, String description, UUID assigneeId) {
        SessionParticipantContext context = validateParticipantAccess(currentUserId, sessionId);
        validateAssignee(assigneeId, context);
        SessionWorkspace workspace = getOrCreateWorkspace(sessionId);

        SessionActionItem actionItem = new SessionActionItem(workspace.getId(), title, description, assigneeId, currentUserId);
        actionItemRepository.save(actionItem);

        return getWorkspace(currentUserId, sessionId);
    }

    @Transactional
    public SessionWorkspaceResponse updateActionItem(UUID currentUserId, UUID sessionId, UUID actionId, String title, String description, UUID assigneeId, String status) {
        SessionParticipantContext context = validateParticipantAccess(currentUserId, sessionId);
        validateAssignee(assigneeId, context);

        SessionActionItem actionItem = actionItemRepository.findById(actionId)
                // The item must belong to THIS session's workspace (participant of session A must not edit session B's items).
                .filter(item -> item.getWorkspaceId().equals(getOrCreateWorkspace(sessionId).getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Action item not found"));

        if (title != null) actionItem.setTitle(title);
        if (description != null) actionItem.setDescription(description);
        if (assigneeId != null) actionItem.setAssigneeId(assigneeId);
        if (status != null) {
            String prevStatus = actionItem.getStatus();
            actionItem.setStatus(status);
            if ("COMPLETED".equalsIgnoreCase(status) && !"COMPLETED".equalsIgnoreCase(prevStatus)) {
                try {
                    timelineService.recordEvent(currentUserId, "SESSION_ACTION_ITEM_COMPLETED", sessionId);
                } catch (Exception ignored) {}
            }
        }
        actionItemRepository.save(actionItem);

        return getWorkspace(currentUserId, sessionId);
    }

    @Transactional
    public SessionWorkspaceResponse deleteActionItem(UUID currentUserId, UUID sessionId, UUID actionId) {
        validateParticipantAccess(currentUserId, sessionId);

        SessionActionItem actionItem = actionItemRepository.findById(actionId)
                // The item must belong to THIS session's workspace (participant of session A must not edit session B's items).
                .filter(item -> item.getWorkspaceId().equals(getOrCreateWorkspace(sessionId).getId()))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Action item not found"));

        actionItemRepository.delete(actionItem);

        return getWorkspace(currentUserId, sessionId);
    }

    @Transactional(readOnly = true)
    public PrivateNoteResponse getPrivateNotes(UUID currentUserId, UUID sessionId) {
        SessionParticipantContext context = validateParticipantAccess(currentUserId, sessionId);
        validateMentorOnly(context);

        SessionMentorPrivateNote note = privateNoteRepository.findBySessionId(sessionId)
                .orElseGet(() -> new SessionMentorPrivateNote(sessionId, currentUserId, ""));

        return new PrivateNoteResponse(
                note.getId(),
                note.getSessionId(),
                note.getMentorId(),
                note.getNotes(),
                note.getUpdatedAt()
        );
    }

    @Transactional
    public PrivateNoteResponse updatePrivateNotes(UUID currentUserId, UUID sessionId, String notes) {
        SessionParticipantContext context = validateParticipantAccess(currentUserId, sessionId);
        validateMentorOnly(context);

        SessionMentorPrivateNote note = privateNoteRepository.findBySessionId(sessionId)
                .orElseGet(() -> new SessionMentorPrivateNote(sessionId, currentUserId, ""));

        note.setNotes(notes);
        privateNoteRepository.save(note);

        return new PrivateNoteResponse(
                note.getId(),
                note.getSessionId(),
                note.getMentorId(),
                note.getNotes(),
                note.getUpdatedAt()
        );
    }
}

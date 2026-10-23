package com.orvix.api.incident.service;

import com.orvix.api.competency.entity.CompetencyAssessmentLevel;
import com.orvix.api.competency.service.CompetencyService;
import com.orvix.api.incident.dto.*;
import com.orvix.api.incident.entity.*;
import com.orvix.api.incident.repository.*;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;

@Service
public class IncidentService {

    private final IncidentScenarioRepository scenarioRepository;
    private final IncidentScenarioEvidenceRepository evidenceRepository;
    private final IncidentRepository incidentRepository;
    private final IncidentHypothesisRepository hypothesisRepository;
    private final IncidentNoteRepository noteRepository;
    private final IncidentPostmortemRepository postmortemRepository;
    private final CompetencyService competencyService;

    public IncidentService(IncidentScenarioRepository scenarioRepository,
                           IncidentScenarioEvidenceRepository evidenceRepository,
                           IncidentRepository incidentRepository,
                           IncidentHypothesisRepository hypothesisRepository,
                           IncidentNoteRepository noteRepository,
                           IncidentPostmortemRepository postmortemRepository,
                           CompetencyService competencyService,
                           com.orvix.api.billing.service.EntitlementService entitlementService) {
        this.scenarioRepository = scenarioRepository;
        this.evidenceRepository = evidenceRepository;
        this.incidentRepository = incidentRepository;
        this.hypothesisRepository = hypothesisRepository;
        this.noteRepository = noteRepository;
        this.postmortemRepository = postmortemRepository;
        this.competencyService = competencyService;
        this.entitlementService = entitlementService;
    }

    private final com.orvix.api.billing.service.EntitlementService entitlementService;

    public List<IncidentScenarioResponse> getAvailableScenarios(UUID companyId) {
        List<IncidentScenario> scenarios;
        if (companyId != null) {
            scenarios = scenarioRepository.findByCompanyIdAndPublication(companyId, "PUBLISHED");
        } else {
            scenarios = scenarioRepository.findByPublication("PUBLISHED");
        }
        return scenarios.stream()
                .map(IncidentScenarioResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @Transactional
    public IncidentResponse createOrGetActiveIncident(UUID userId, UUID scenarioId) {
        IncidentScenario scenario = scenarioRepository.findById(scenarioId)
                .filter(s -> !"DRAFT".equals(s.getPublication())) // drafts exist only in the admin editor
                .orElseThrow(() -> new IllegalArgumentException("Incident scenario not found: " + scenarioId));

        Incident incident = incidentRepository.findByUserIdAndScenarioId(userId, scenarioId)
                .orElseGet(() -> {
                    // Archived incidents stay open to engineers already working them, but take no newcomers.
                    if (!"PUBLISHED".equals(scenario.getPublication())) {
                        throw new org.springframework.web.server.ResponseStatusException(
                                org.springframework.http.HttpStatus.CONFLICT, "This incident is no longer available.");
                    }
                    // Free accounts start new work only in their one company; existing incidents stay open to them.
                    entitlementService.requireCompanyAccess(userId, scenario.getCompanyId());
                    Incident newIncident = new Incident(
                            UUID.randomUUID(),
                            userId,
                            scenarioId,
                            scenario.getCompanyId(),
                            scenario.getProductId(),
                            scenario.getSeverity(),
                            scenario.getSymptoms(),
                            scenario.getImpact()
                    );
                    return incidentRepository.save(newIncident);
                });

        return buildIncidentResponse(incident, scenario);
    }

    @Transactional
    public IncidentResponse getIncident(UUID userId, UUID incidentId) {
        Incident incident = getValidatedIncident(userId, incidentId);
        IncidentScenario scenario = scenarioRepository.findById(incident.getScenarioId())
                .orElseThrow(() -> new IllegalArgumentException("Scenario not found"));

        if (incident.getStatus() == IncidentStatus.CREATED) {
            incident.setStatus(IncidentStatus.INVESTIGATING);
            incident.setUpdatedAt(OffsetDateTime.now());
            incidentRepository.save(incident);
        }

        return buildIncidentResponse(incident, scenario);
    }

    public List<IncidentResponse> getUserIncidents(UUID userId) {
        List<Incident> incidents = incidentRepository.findByUserIdOrderByCreatedAtDesc(userId);
        return incidents.stream().map(inc -> {
            IncidentScenario scenario = scenarioRepository.findById(inc.getScenarioId()).orElse(null);
            String title = scenario != null ? scenario.getTitle() : "Production Incident";
            UUID permFixId = scenario != null ? scenario.getPermanentFixAssignmentId() : null;
            return IncidentResponse.fromEntity(
                    inc,
                    title,
                    getHypothesesDTOs(inc.getId()),
                    getNotesDTOs(inc.getId()),
                    getPostmortemDTO(inc.getId()),
                    permFixId
            );
        }).collect(Collectors.toList());
    }

    @Transactional
    public List<IncidentEvidenceDTO> getEvidence(UUID userId, UUID incidentId, EvidenceType evidenceType) {
        Incident incident = getValidatedIncident(userId, incidentId);

        if (incident.getStatus() == IncidentStatus.CREATED) {
            incident.setStatus(IncidentStatus.INVESTIGATING);
            incident.setUpdatedAt(OffsetDateTime.now());
            incidentRepository.save(incident);
        }

        List<IncidentScenarioEvidence> evidences;
        if (evidenceType != null) {
            evidences = evidenceRepository.findByScenarioIdAndEvidenceType(incident.getScenarioId(), evidenceType)
                    .map(List::of)
                    .orElse(List.of());
        } else {
            evidences = evidenceRepository.findByScenarioIdOrderBySortOrderAsc(incident.getScenarioId());
        }

        return evidences.stream()
                .map(IncidentEvidenceDTO::fromEntity)
                .collect(Collectors.toList());
    }

    @Transactional
    public IncidentHypothesisDTO createHypothesis(UUID userId, UUID incidentId, CreateHypothesisRequest request) {
        Incident incident = getValidatedIncident(userId, incidentId);

        if (incident.getStatus() == IncidentStatus.CREATED) {
            incident.setStatus(IncidentStatus.INVESTIGATING);
            incident.setUpdatedAt(OffsetDateTime.now());
            incidentRepository.save(incident);
        }

        IncidentHypothesis hypothesis = new IncidentHypothesis(
                UUID.randomUUID(),
                incidentId,
                userId,
                request.statement(),
                request.evidenceReference(),
                HypothesisStatus.PROPOSED
        );

        IncidentHypothesis saved = hypothesisRepository.save(hypothesis);
        return IncidentHypothesisDTO.fromEntity(saved);
    }

    @Transactional
    public IncidentHypothesisDTO updateHypothesisStatus(UUID userId, UUID hypothesisId, UpdateHypothesisStatusRequest request) {
        IncidentHypothesis hypothesis = hypothesisRepository.findById(hypothesisId)
                .orElseThrow(() -> new IllegalArgumentException("Hypothesis not found: " + hypothesisId));

        if (!hypothesis.getUserId().equals(userId)) {
            throw new AccessDeniedException("Unauthorized to modify hypothesis");
        }

        hypothesis.setStatus(request.status());
        IncidentHypothesis saved = hypothesisRepository.save(hypothesis);
        return IncidentHypothesisDTO.fromEntity(saved);
    }

    @Transactional
    public IncidentNoteDTO addNote(UUID userId, UUID incidentId, CreateNoteRequest request) {
        getValidatedIncident(userId, incidentId);

        IncidentNote note = new IncidentNote(
                UUID.randomUUID(),
                incidentId,
                userId,
                request.content(),
                request.authorRole()
        );

        IncidentNote saved = noteRepository.save(note);
        return IncidentNoteDTO.fromEntity(saved);
    }

    @Transactional
    public IncidentResponse proposeMitigation(UUID userId, UUID incidentId, ProposeMitigationRequest request) {
        Incident incident = getValidatedIncident(userId, incidentId);
        IncidentScenario scenario = scenarioRepository.findById(incident.getScenarioId())
                .orElseThrow(() -> new IllegalArgumentException("Scenario not found"));

        incident.setIdentifiedRootCause(request.identifiedRootCause());
        incident.setChosenMitigation(request.mitigationAction());
        incident.setStatus(IncidentStatus.MITIGATING);
        incident.setUpdatedAt(OffsetDateTime.now());
        Incident saved = incidentRepository.save(incident);

        return buildIncidentResponse(saved, scenario);
    }

    @Transactional
    public IncidentResponse resolveIncident(UUID userId, UUID incidentId, ResolveIncidentRequest request) {
        Incident incident = getValidatedIncident(userId, incidentId);
        IncidentScenario scenario = scenarioRepository.findById(incident.getScenarioId())
                .orElseThrow(() -> new IllegalArgumentException("Scenario not found"));

        incident.setStatus(IncidentStatus.RESOLVED);
        incident.setResolvedAt(OffsetDateTime.now());
        incident.setUpdatedAt(OffsetDateTime.now());
        Incident saved = incidentRepository.save(incident);

        if (request.resolutionNotes() != null && !request.resolutionNotes().isBlank()) {
            noteRepository.save(new IncidentNote(
                    UUID.randomUUID(),
                    incidentId,
                    userId,
                    "Resolution Notes: " + request.resolutionNotes(),
                    "Incident Commander"
            ));
        }

        return buildIncidentResponse(saved, scenario);
    }

    @Transactional
    public IncidentResponse submitPostmortem(UUID userId, UUID incidentId, SubmitPostmortemRequest request) {
        Incident incident = getValidatedIncident(userId, incidentId);
        IncidentScenario scenario = scenarioRepository.findById(incident.getScenarioId())
                .orElseThrow(() -> new IllegalArgumentException("Scenario not found"));

        IncidentPostmortem postmortem = postmortemRepository.findByIncidentId(incidentId)
                .orElseGet(() -> new IncidentPostmortem(
                        UUID.randomUUID(),
                        incidentId,
                        userId,
                        request.summary(),
                        request.impactSummary(),
                        request.timelineSummary(),
                        request.rootCauseSummary(),
                        request.mitigationSummary(),
                        request.followUpActions()
                ));

        postmortem.setSummary(request.summary());
        postmortem.setImpactSummary(request.impactSummary());
        postmortem.setTimelineSummary(request.timelineSummary());
        postmortem.setRootCauseSummary(request.rootCauseSummary());
        postmortem.setMitigationSummary(request.mitigationSummary());
        postmortem.setFollowUpActions(request.followUpActions());
        postmortemRepository.save(postmortem);

        incident.setStatus(IncidentStatus.POSTMORTEM);
        incident.setUpdatedAt(OffsetDateTime.now());
        Incident saved = incidentRepository.save(incident);

        // Record Competency Evidence for Operational Reasoning
        try {
            competencyService.recordEvidence(
                    userId,
                    "SYSTEM_DESIGN",
                    null,
                    scenario.getPermanentFixAssignmentId(),
                    CompetencyAssessmentLevel.CAPABLE,
                    "Demonstrated root-cause identification and mitigation during Incident: " + scenario.getTitle(),
                    "INCIDENT_POSTMORTEM"
            );
        } catch (Exception ignored) {}

        return buildIncidentResponse(saved, scenario);
    }

    private Incident getValidatedIncident(UUID userId, UUID incidentId) {
        Incident incident = incidentRepository.findById(incidentId)
                .orElseThrow(() -> new IllegalArgumentException("Incident not found: " + incidentId));

        if (!incident.getUserId().equals(userId)) {
            throw new AccessDeniedException("Unauthorized access to incident " + incidentId);
        }
        return incident;
    }

    private IncidentResponse buildIncidentResponse(Incident incident, IncidentScenario scenario) {
        return IncidentResponse.fromEntity(
                incident,
                scenario.getTitle(),
                getHypothesesDTOs(incident.getId()),
                getNotesDTOs(incident.getId()),
                getPostmortemDTO(incident.getId()),
                scenario.getPermanentFixAssignmentId()
        );
    }

    private List<IncidentHypothesisDTO> getHypothesesDTOs(UUID incidentId) {
        return hypothesisRepository.findByIncidentIdOrderByCreatedAtAsc(incidentId).stream()
                .map(IncidentHypothesisDTO::fromEntity)
                .collect(Collectors.toList());
    }

    private List<IncidentNoteDTO> getNotesDTOs(UUID incidentId) {
        return noteRepository.findByIncidentIdOrderByCreatedAtAsc(incidentId).stream()
                .map(IncidentNoteDTO::fromEntity)
                .collect(Collectors.toList());
    }

    private IncidentPostmortemDTO getPostmortemDTO(UUID incidentId) {
        return postmortemRepository.findByIncidentId(incidentId)
                .map(IncidentPostmortemDTO::fromEntity)
                .orElse(null);
    }
}

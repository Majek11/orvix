package com.orvix.api.incident.controller;

import com.orvix.api.incident.dto.*;
import com.orvix.api.incident.entity.EvidenceType;
import com.orvix.api.incident.service.IncidentService;
import jakarta.validation.Valid;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/incidents")
public class IncidentController {

    private final IncidentService incidentService;

    public IncidentController(IncidentService incidentService) {
        this.incidentService = incidentService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping("/scenarios")
    public List<IncidentScenarioResponse> getAvailableScenarios(
            @RequestParam(required = false) UUID companyId) {
        return incidentService.getAvailableScenarios(companyId);
    }

    @PostMapping("/start/{scenarioId}")
    public IncidentResponse createOrGetActiveIncident(@PathVariable UUID scenarioId) {
        return incidentService.createOrGetActiveIncident(getUserId(), scenarioId);
    }

    @GetMapping
    public List<IncidentResponse> getUserIncidents() {
        return incidentService.getUserIncidents(getUserId());
    }

    @GetMapping("/{id:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}}")
    public IncidentResponse getIncident(@PathVariable UUID id) {
        return incidentService.getIncident(getUserId(), id);
    }

    @GetMapping("/{id:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}}/evidence")
    public List<IncidentEvidenceDTO> getEvidence(
            @PathVariable UUID id,
            @RequestParam(required = false) EvidenceType type) {
        return incidentService.getEvidence(getUserId(), id, type);
    }

    @PostMapping("/{id:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}}/hypotheses")
    public IncidentHypothesisDTO createHypothesis(
            @PathVariable UUID id,
            @Valid @RequestBody CreateHypothesisRequest request) {
        return incidentService.createHypothesis(getUserId(), id, request);
    }

    @PatchMapping("/hypotheses/{hypothesisId:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}}")
    public IncidentHypothesisDTO updateHypothesisStatus(
            @PathVariable UUID hypothesisId,
            @Valid @RequestBody UpdateHypothesisStatusRequest request) {
        return incidentService.updateHypothesisStatus(getUserId(), hypothesisId, request);
    }

    @PostMapping("/{id:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}}/notes")
    public IncidentNoteDTO addNote(
            @PathVariable UUID id,
            @Valid @RequestBody CreateNoteRequest request) {
        return incidentService.addNote(getUserId(), id, request);
    }

    @PostMapping("/{id:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}}/mitigate")
    public IncidentResponse proposeMitigation(
            @PathVariable UUID id,
            @Valid @RequestBody ProposeMitigationRequest request) {
        return incidentService.proposeMitigation(getUserId(), id, request);
    }

    @PostMapping("/{id:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}}/resolve")
    public IncidentResponse resolveIncident(
            @PathVariable UUID id,
            @Valid @RequestBody ResolveIncidentRequest request) {
        return incidentService.resolveIncident(getUserId(), id, request);
    }

    @PostMapping("/{id:[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}}/postmortem")
    public IncidentResponse submitPostmortem(
            @PathVariable UUID id,
            @Valid @RequestBody SubmitPostmortemRequest request) {
        return incidentService.submitPostmortem(getUserId(), id, request);
    }
}

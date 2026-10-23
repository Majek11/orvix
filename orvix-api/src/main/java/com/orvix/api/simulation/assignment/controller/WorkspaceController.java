package com.orvix.api.simulation.assignment.controller;

import com.orvix.api.simulation.assignment.dto.WorkspaceResponse;
import com.orvix.api.simulation.work.service.WorkSimulationEngine;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/journey/workspace")
public class WorkspaceController {

    private final WorkSimulationEngine workSimulationEngine;
    private final com.orvix.api.simulation.assignment.service.NextTicketService nextTicketService;

    private final com.orvix.api.starter.StarterService starterService;

    public WorkspaceController(WorkSimulationEngine workSimulationEngine,
                               com.orvix.api.simulation.assignment.service.NextTicketService nextTicketService,
                               com.orvix.api.starter.StarterService starterService) {
        this.workSimulationEngine = workSimulationEngine;
        this.nextTicketService = nextTicketService;
        this.starterService = starterService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping
    public WorkspaceResponse getWorkspace() {
        return workSimulationEngine.loadWorkSimulation(getUserId());
    }

    /** Leaves a finished ticket for the next one at the engineer's company; returns the new workspace. */
    @PostMapping("/next")
    public WorkspaceResponse startNextTicket() {
        UUID userId = getUserId();
        nextTicketService.startNext(userId);
        return workSimulationEngine.loadWorkSimulation(userId);
    }

    /** The ticket's starter repository and its latest checks (read from GitHub on request). */
    @GetMapping("/starter")
    public com.orvix.api.starter.StarterService.StarterStatus starterStatus() {
        return starterService.status(getUserId());
    }

    /** Creates the ticket's starter repository in the engineer's GitHub account and links it. */
    @PostMapping("/starter")
    public com.orvix.api.starter.StarterService.StarterStatus createStarter(@org.springframework.web.bind.annotation.RequestBody(required = false) java.util.Map<String, Object> body) {
        boolean isPrivate = body != null && Boolean.TRUE.equals(body.get("private"));
        return starterService.create(getUserId(), isPrivate);
    }
}

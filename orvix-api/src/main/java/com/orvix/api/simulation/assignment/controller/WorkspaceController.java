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

    public WorkspaceController(WorkSimulationEngine workSimulationEngine,
                               com.orvix.api.simulation.assignment.service.NextTicketService nextTicketService) {
        this.workSimulationEngine = workSimulationEngine;
        this.nextTicketService = nextTicketService;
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
}

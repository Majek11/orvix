package com.orvix.api.simulation.assignment.controller;

import com.orvix.api.simulation.assignment.dto.WorkspaceResponse;
import com.orvix.api.simulation.work.service.WorkSimulationEngine;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/journey/workspace")
public class WorkspaceController {

    private final WorkSimulationEngine workSimulationEngine;

    public WorkspaceController(WorkSimulationEngine workSimulationEngine) {
        this.workSimulationEngine = workSimulationEngine;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping
    public WorkspaceResponse getWorkspace() {
        return workSimulationEngine.loadWorkSimulation(getUserId());
    }
}

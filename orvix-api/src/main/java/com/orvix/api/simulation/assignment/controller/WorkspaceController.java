package com.orvix.api.simulation.assignment.controller;

import com.orvix.api.simulation.assignment.dto.WorkspaceResponse;
import com.orvix.api.simulation.assignment.service.WorkspaceService;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/journey/workspace")
public class WorkspaceController {

    private final WorkspaceService workspaceService;

    public WorkspaceController(WorkspaceService workspaceService) {
        this.workspaceService = workspaceService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping
    public WorkspaceResponse getWorkspace() {
        return workspaceService.getWorkspace(getUserId());
    }
}

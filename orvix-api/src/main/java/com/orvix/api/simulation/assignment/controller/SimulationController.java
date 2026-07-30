package com.orvix.api.simulation.assignment.controller;

import com.orvix.api.simulation.assignment.dto.SimulationResponse;
import com.orvix.api.simulation.assignment.service.SimulationService;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/journey/simulation")
public class SimulationController {

    private final SimulationService simulationService;

    public SimulationController(SimulationService simulationService) {
        this.simulationService = simulationService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping
    public SimulationResponse getSimulation() {
        return simulationService.getOrCreateSimulation(getUserId());
    }
}

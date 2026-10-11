package com.orvix.api.company.controller;

import com.orvix.api.company.dto.*;
import com.orvix.api.company.service.CompanyWorldService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1")
public class CompanyWorldController {

    private final CompanyWorldService service;

    public CompanyWorldController(CompanyWorldService service) {
        this.service = service;
    }

    private UUID userId() {
        return UUID.fromString((String) SecurityContextHolder.getContext().getAuthentication().getPrincipal());
    }

    @GetMapping("/company")
    public ResponseEntity<CompanyHomeDTO> getCompanyHome() {
        return ResponseEntity.ok(service.getCompanyHome(userId()));
    }

    @GetMapping("/company/products")
    public ResponseEntity<List<ProductOverviewDTO>> getProducts() {
        return ResponseEntity.ok(service.getProducts(userId()));
    }

    @GetMapping("/company/teams")
    public ResponseEntity<List<TeamSummaryDTO>> getTeams() {
        return ResponseEntity.ok(service.getTeams(userId()));
    }

    @GetMapping("/company/team")
    public ResponseEntity<TeamSummaryDTO> getMyTeam() {
        return ResponseEntity.ok(service.getMyTeam(userId()));
    }

    @GetMapping("/company/initiatives")
    public ResponseEntity<List<InitiativeSummaryDTO>> getInitiatives() {
        return ResponseEntity.ok(service.getInitiatives(userId()));
    }

    @GetMapping("/company/constraints")
    public ResponseEntity<List<String>> getConstraints() {
        return ResponseEntity.ok(service.getConstraints(userId()));
    }

    @GetMapping("/products/{id}")
    public ResponseEntity<ProductOverviewDTO> getProduct(@PathVariable UUID id) {
        return ResponseEntity.ok(service.getProduct(userId(), id));
    }

    @GetMapping("/products/{id}/architecture")
    public ResponseEntity<ArchitectureViewDTO> getArchitecture(@PathVariable UUID id) {
        return ResponseEntity.ok(service.getArchitecture(userId(), id));
    }

    @GetMapping("/teams/{id}")
    public ResponseEntity<TeamSummaryDTO> getTeam(@PathVariable UUID id) {
        return ResponseEntity.ok(service.getTeam(userId(), id));
    }
}

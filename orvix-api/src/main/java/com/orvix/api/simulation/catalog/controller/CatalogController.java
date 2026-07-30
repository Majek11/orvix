package com.orvix.api.simulation.catalog.controller;

import com.orvix.api.simulation.catalog.dto.CatalogResponse;
import com.orvix.api.simulation.catalog.service.CatalogService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/journey")
public class CatalogController {

    private final CatalogService catalogService;

    public CatalogController(CatalogService catalogService) {
        this.catalogService = catalogService;
    }

    private UUID getUserId() {
        String userIdStr = (String) SecurityContextHolder.getContext().getAuthentication().getPrincipal();
        return UUID.fromString(userIdStr);
    }

    @GetMapping("/catalog")
    public List<CatalogResponse> getCatalog() {
        return catalogService.getCatalog();
    }

    @GetMapping("/companies/enrolled")
    public ResponseEntity<CatalogResponse> getEnrolledCompany() {
        return catalogService.getEnrolledCompany(getUserId())
                .map(ResponseEntity::ok)
                .orElse(ResponseEntity.noContent().build());
    }

    @PostMapping("/companies/{id}/enroll")
    @ResponseStatus(HttpStatus.CREATED)
    public void enroll(@PathVariable UUID id) {
        catalogService.enroll(getUserId(), id);
    }
}

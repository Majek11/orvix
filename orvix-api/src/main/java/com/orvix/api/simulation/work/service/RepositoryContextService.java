package com.orvix.api.simulation.work.service;

import com.orvix.api.simulation.repository.entity.Repository;
import com.orvix.api.simulation.repository.repository.RepositoryRepository;
import org.springframework.stereotype.Service;
import java.util.UUID;

@Service
public class RepositoryContextService {
    private final RepositoryRepository repositoryRepository;

    public RepositoryContextService(RepositoryRepository repositoryRepository) {
        this.repositoryRepository = repositoryRepository;
    }

    public Repository getRepositoryContext(UUID repositoryId) {
        return repositoryRepository.findById(repositoryId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND, "Repository context not found"));
    }
}

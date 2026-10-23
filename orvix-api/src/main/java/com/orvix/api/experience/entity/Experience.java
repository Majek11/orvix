package com.orvix.api.experience.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.util.UUID;
import java.time.LocalDateTime;

@Entity
@Table(name = "experiences")
public class Experience {

    @Id
    private UUID id;

    @Column(nullable = false)
    private String title;

    @Column(nullable = false)
    private String prompt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;
    /** DRAFT, PUBLISHED or ARCHIVED (V44). Engineers list and submit to PUBLISHED scenarios only. */
    private String publication = "PUBLISHED";
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public Experience() {
    }

    public Experience(UUID id, String title, String prompt, LocalDateTime createdAt) {
        this.id = id;
        this.title = title;
        this.prompt = prompt;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public String getPrompt() { return prompt; }
    public void setPrompt(String prompt) { this.prompt = prompt; }

    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
    public String getPublication() { return publication; }
    public void setPublication(String publication) { this.publication = publication; }
    public LocalDateTime getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(LocalDateTime updatedAt) { this.updatedAt = updatedAt; }
}

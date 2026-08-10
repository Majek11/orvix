package com.orvix.api.experience.entity;

import jakarta.persistence.*;
import java.time.ZonedDateTime;
import java.util.UUID;
import com.orvix.api.identity.entity.User;
import com.orvix.api.simulation.work.entity.WorkAssignment;

@Entity
@Table(name = "experience_feedback")
public class ExperienceFeedback {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false)
    private User user;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "work_id", nullable = false)
    private WorkAssignment work;

    private short difficulty;
    private short realism;
    private short clarity;
    private String notes;

    @Column(name = "created_at")
    private ZonedDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = ZonedDateTime.now();
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public WorkAssignment getWork() { return work; }
    public void setWork(WorkAssignment work) { this.work = work; }
    public short getDifficulty() { return difficulty; }
    public void setDifficulty(short difficulty) { this.difficulty = difficulty; }
    public short getRealism() { return realism; }
    public void setRealism(short realism) { this.realism = realism; }
    public short getClarity() { return clarity; }
    public void setClarity(short clarity) { this.clarity = clarity; }
    public String getNotes() { return notes; }
    public void setNotes(String notes) { this.notes = notes; }
    public ZonedDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(ZonedDateTime createdAt) { this.createdAt = createdAt; }
}

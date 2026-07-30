package com.orvix.api.simulation.assignment.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.util.UUID;
import java.time.LocalDateTime;

@Entity
@Table(name = "engineer_assignments")
public class EngineerAssignment {
    @Id
    private UUID id;
    @Column(name = "user_id")
    private UUID userId;
    @Column(name = "task_id")
    private UUID taskId;
    private String status;
    @Column(name = "assigned_at")
    private LocalDateTime assignedAt;

    public EngineerAssignment() {}

    public EngineerAssignment(UUID id, UUID userId, UUID taskId, String status, LocalDateTime assignedAt) {
        this.id = id;
        this.userId = userId;
        this.taskId = taskId;
        this.status = status;
        this.assignedAt = assignedAt;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getTaskId() { return taskId; }
    public String getStatus() { return status; }
    public LocalDateTime getAssignedAt() { return assignedAt; }
}

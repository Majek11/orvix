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
    @Column(name = "work_assignment_id")
    private UUID workAssignmentId;
    private String status;
    @Column(name = "assigned_at")
    private LocalDateTime assignedAt;
    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    public EngineerAssignment() {}

    public EngineerAssignment(UUID id, UUID userId, UUID taskId, UUID workAssignmentId, String status, LocalDateTime assignedAt) {
        this.id = id;
        this.userId = userId;
        this.taskId = taskId;
        this.workAssignmentId = workAssignmentId;
        this.status = status;
        this.assignedAt = assignedAt;
    }

    // Legacy constructor
    public EngineerAssignment(UUID id, UUID userId, UUID taskId, String status, LocalDateTime assignedAt) {
        this(id, userId, taskId, null, status, assignedAt);
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getTaskId() { return taskId; }
    public UUID getWorkAssignmentId() { return workAssignmentId; }
    public String getStatus() { return status; }
    public LocalDateTime getAssignedAt() { return assignedAt; }
    public LocalDateTime getCompletedAt() { return completedAt; }

    /** The engineer moved on to their next ticket; this one stays in their history. */
    public void complete() {
        this.status = "COMPLETED";
        this.completedAt = LocalDateTime.now();
    }
}

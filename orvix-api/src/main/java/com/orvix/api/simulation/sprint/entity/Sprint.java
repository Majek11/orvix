package com.orvix.api.simulation.sprint.entity;

import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.Column;
import java.util.UUID;
import java.time.LocalDateTime;

@Entity
@Table(name = "sprints")
public class Sprint {
    @Id
    private UUID id;
    @Column(name = "team_id")
    private UUID teamId;
    private String title;
    private String goal;
    private String status;
    @Column(name = "start_date")
    private LocalDateTime startDate;
    @Column(name = "end_date")
    private LocalDateTime endDate;

    public Sprint() {}

    public UUID getId() { return id; }
    public UUID getTeamId() { return teamId; }
    public String getTitle() { return title; }
    public String getGoal() { return goal; }
    public String getStatus() { return status; }
    public LocalDateTime getStartDate() { return startDate; }
    public LocalDateTime getEndDate() { return endDate; }

    public static Sprint create(UUID teamId) {
        Sprint s = new Sprint();
        s.id = UUID.randomUUID();
        s.teamId = teamId;
        return s;
    }

    public void edit(String title, String goal, String status, LocalDateTime startDate, LocalDateTime endDate) {
        this.title = title;
        this.goal = goal;
        this.status = status;
        this.startDate = startDate;
        this.endDate = endDate;
    }
}

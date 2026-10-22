package com.orvix.api.mentor.entity;

import jakarta.persistence.*;

import java.time.OffsetDateTime;
import java.util.UUID;

/** One billed mentor reply (see V40__mentor_usage.sql). */
@Entity
@Table(name = "mentor_usage")
public class MentorUsage {

    public enum Kind { SESSION_OPEN, MESSAGE, HINT, INCIDENT }

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false)
    private UUID userId;

    @Column(name = "mentor_session_id")
    private UUID mentorSessionId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Kind kind;

    @Column(nullable = false)
    private String provider;

    @Column(nullable = false)
    private String model;

    @Column(name = "prompt_version", nullable = false)
    private String promptVersion;

    @Column(name = "input_tokens", nullable = false)
    private long inputTokens;

    @Column(name = "output_tokens", nullable = false)
    private long outputTokens;

    @Column(name = "cache_read_tokens", nullable = false)
    private long cacheReadTokens;

    @Column(name = "cache_write_tokens", nullable = false)
    private long cacheWriteTokens;

    @Column(name = "cost_micros", nullable = false)
    private long costMicros;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    protected MentorUsage() {}

    public MentorUsage(UUID userId, UUID mentorSessionId, Kind kind, String provider, String model, String promptVersion,
                       long inputTokens, long outputTokens, long cacheReadTokens, long cacheWriteTokens, long costMicros) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.mentorSessionId = mentorSessionId;
        this.kind = kind;
        this.provider = provider;
        this.model = model;
        this.promptVersion = promptVersion;
        this.inputTokens = inputTokens;
        this.outputTokens = outputTokens;
        this.cacheReadTokens = cacheReadTokens;
        this.cacheWriteTokens = cacheWriteTokens;
        this.costMicros = costMicros;
        this.createdAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public UUID getMentorSessionId() { return mentorSessionId; }
    public Kind getKind() { return kind; }
    public String getProvider() { return provider; }
    public String getModel() { return model; }
    public String getPromptVersion() { return promptVersion; }
    public long getInputTokens() { return inputTokens; }
    public long getOutputTokens() { return outputTokens; }
    public long getCacheReadTokens() { return cacheReadTokens; }
    public long getCacheWriteTokens() { return cacheWriteTokens; }
    public long getCostMicros() { return costMicros; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}

package com.orvix.api.outcome.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "outcome_reflections")
public class OutcomeReflection {
    @Id private UUID id;
    @Column(name = "outcome_id", nullable = false) private UUID outcomeId;
    @Column(name = "user_id", nullable = false) private UUID userId;
    @Column(name = "what_went_as_expected", nullable = false, columnDefinition = "TEXT") private String whatWentAsExpected;
    @Column(name = "what_surprised_you", nullable = false, columnDefinition = "TEXT") private String whatSurprisedYou;
    @Column(name = "wrong_assumption", nullable = false, columnDefinition = "TEXT") private String wrongAssumption;
    @Column(name = "underestimated_trade_off", nullable = false, columnDefinition = "TEXT") private String underestimatedTradeOff;
    @Column(name = "would_decide_same", nullable = false) private String wouldDecideSame;
    @Column(name = "what_would_change", nullable = false, columnDefinition = "TEXT") private String whatWouldChange;
    @Column(name = "created_at", nullable = false) private OffsetDateTime createdAt;

    public OutcomeReflection() {}

    public OutcomeReflection(UUID outcomeId, UUID userId, String whatWentAsExpected,
                              String whatSurprisedYou, String wrongAssumption,
                              String underestimatedTradeOff, String wouldDecideSame,
                              String whatWouldChange) {
        this.id = UUID.randomUUID();
        this.outcomeId = outcomeId;
        this.userId = userId;
        this.whatWentAsExpected = whatWentAsExpected;
        this.whatSurprisedYou = whatSurprisedYou;
        this.wrongAssumption = wrongAssumption;
        this.underestimatedTradeOff = underestimatedTradeOff;
        this.wouldDecideSame = wouldDecideSame;
        this.whatWouldChange = whatWouldChange;
        this.createdAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getOutcomeId() { return outcomeId; }
    public UUID getUserId() { return userId; }
    public String getWhatWentAsExpected() { return whatWentAsExpected; }
    public String getWhatSurprisedYou() { return whatSurprisedYou; }
    public String getWrongAssumption() { return wrongAssumption; }
    public String getUnderestimatedTradeOff() { return underestimatedTradeOff; }
    public String getWouldDecideSame() { return wouldDecideSame; }
    public String getWhatWouldChange() { return whatWouldChange; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
}

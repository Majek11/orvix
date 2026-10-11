package com.orvix.api.competency.entity;

public enum CompetencyAssessmentLevel {
    NOT_OBSERVED(0),
    INTRODUCED(1),
    DEVELOPING(2),
    CAPABLE(3),
    STRONG(4);

    private final int rank;

    CompetencyAssessmentLevel(int rank) {
        this.rank = rank;
    }

    public int getRank() {
        return rank;
    }

    public boolean isAtLeast(CompetencyAssessmentLevel other) {
        return this.rank >= other.rank;
    }
}

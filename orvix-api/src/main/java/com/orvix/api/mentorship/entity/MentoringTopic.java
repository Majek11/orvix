package com.orvix.api.mentorship.entity;

public enum MentoringTopic {
    SYSTEM_DESIGN("System Design"),
    ARCHITECTURE("Architecture"),
    CODE_REVIEW("Code Review"),
    DEBUGGING("Debugging"),
    DATABASE_DESIGN("Database Design"),
    DISTRIBUTED_SYSTEMS("Distributed Systems"),
    CAREER("Career Development"),
    ENGINEERING_LEADERSHIP("Engineering Leadership"),
    OTHER("Other");

    private final String label;

    MentoringTopic(String label) {
        this.label = label;
    }

    public String getLabel() {
        return label;
    }
}

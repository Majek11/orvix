package com.orvix.api.engineering.review.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "engineering_reviews")
public class EngineeringReview {

    @Id
    private UUID id;

    @Column(name = "work_repository_link_id", nullable = false)
    private UUID workRepositoryLinkId;

    @Column(name = "github_pull_request_id")
    private UUID githubPullRequestId;

    @Column(name = "reviewer_id")
    private UUID reviewerId;

    @Enumerated(EnumType.STRING)
    @Column(name = "reviewer_type", nullable = false)
    private ReviewerType reviewerType;

    @Column(name = "reviewer_name", nullable = false)
    private String reviewerName;

    @Column(name = "iteration_number", nullable = false)
    private Integer iterationNumber;

    @Enumerated(EnumType.STRING)
    @Column(name = "decision", nullable = false)
    private ReviewDecision decision;

    @Column(name = "overall_assessment", nullable = false, columnDefinition = "TEXT")
    private String overallAssessment;

    @Column(name = "strengths", columnDefinition = "TEXT")
    private String strengths;

    @Column(name = "concerns", columnDefinition = "TEXT")
    private String concerns;

    @Column(name = "questions", columnDefinition = "TEXT")
    private String questions;

    @Column(name = "suggestions", columnDefinition = "TEXT")
    private String suggestions;

    @Column(name = "required_changes", columnDefinition = "TEXT")
    private String requiredChanges;

    @Column(name = "optional_improvements", columnDefinition = "TEXT")
    private String optionalImprovements;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    public EngineeringReview() {
    }

    public EngineeringReview(UUID id, UUID workRepositoryLinkId, UUID githubPullRequestId,
                             UUID reviewerId, ReviewerType reviewerType, String reviewerName,
                             Integer iterationNumber, ReviewDecision decision, String overallAssessment,
                             String strengths, String concerns, String questions, String suggestions,
                             String requiredChanges, String optionalImprovements, OffsetDateTime createdAt) {
        this.id = id;
        this.workRepositoryLinkId = workRepositoryLinkId;
        this.githubPullRequestId = githubPullRequestId;
        this.reviewerId = reviewerId;
        this.reviewerType = reviewerType;
        this.reviewerName = reviewerName;
        this.iterationNumber = iterationNumber;
        this.decision = decision;
        this.overallAssessment = overallAssessment;
        this.strengths = strengths;
        this.concerns = concerns;
        this.questions = questions;
        this.suggestions = suggestions;
        this.requiredChanges = requiredChanges;
        this.optionalImprovements = optionalImprovements;
        this.createdAt = createdAt;
    }

    public UUID getId() { return id; }
    public void setId(UUID id) { this.id = id; }

    public UUID getWorkRepositoryLinkId() { return workRepositoryLinkId; }
    public void setWorkRepositoryLinkId(UUID workRepositoryLinkId) { this.workRepositoryLinkId = workRepositoryLinkId; }

    public UUID getGithubPullRequestId() { return githubPullRequestId; }
    public void setGithubPullRequestId(UUID githubPullRequestId) { this.githubPullRequestId = githubPullRequestId; }

    public UUID getReviewerId() { return reviewerId; }
    public void setReviewerId(UUID reviewerId) { this.reviewerId = reviewerId; }

    public ReviewerType getReviewerType() { return reviewerType; }
    public void setReviewerType(ReviewerType reviewerType) { this.reviewerType = reviewerType; }

    public String getReviewerName() { return reviewerName; }
    public void setReviewerName(String reviewerName) { this.reviewerName = reviewerName; }

    public Integer getIterationNumber() { return iterationNumber; }
    public void setIterationNumber(Integer iterationNumber) { this.iterationNumber = iterationNumber; }

    public ReviewDecision getDecision() { return decision; }
    public void setDecision(ReviewDecision decision) { this.decision = decision; }

    public String getOverallAssessment() { return overallAssessment; }
    public void setOverallAssessment(String overallAssessment) { this.overallAssessment = overallAssessment; }

    public String getStrengths() { return strengths; }
    public void setStrengths(String strengths) { this.strengths = strengths; }

    public String getConcerns() { return concerns; }
    public void setConcerns(String concerns) { this.concerns = concerns; }

    public String getQuestions() { return questions; }
    public void setQuestions(String questions) { this.questions = questions; }

    public String getSuggestions() { return suggestions; }
    public void setSuggestions(String suggestions) { this.suggestions = suggestions; }

    public String getRequiredChanges() { return requiredChanges; }
    public void setRequiredChanges(String requiredChanges) { this.requiredChanges = requiredChanges; }

    public String getOptionalImprovements() { return optionalImprovements; }
    public void setOptionalImprovements(String optionalImprovements) { this.optionalImprovements = optionalImprovements; }

    public OffsetDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(OffsetDateTime createdAt) { this.createdAt = createdAt; }
}

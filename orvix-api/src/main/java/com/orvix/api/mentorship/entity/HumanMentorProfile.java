package com.orvix.api.mentorship.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Entity
@Table(name = "mentor_profiles")
public class HumanMentorProfile {

    @Id
    private UUID id;

    @Column(name = "user_id", nullable = false, unique = true)
    private UUID userId;

    private String headline;

    @Column(columnDefinition = "TEXT")
    private String bio;

    private String company;

    private String role;

    @Column(name = "years_experience")
    private Integer yearsExperience = 0;

    @Column(name = "is_published", nullable = false)
    private Boolean isPublished = false;

    @Column(name = "scheduling_provider", nullable = false)
    private String schedulingProvider = "CALENDLY";

    @Column(name = "calendly_url")
    private String calendlyUrl;

    @Column(name = "calendly_user_uri")
    private String calendlyUserUri;

    @Column(name = "scheduling_connected", nullable = false)
    private Boolean schedulingConnected = false;

    @OneToMany(mappedBy = "mentorProfile", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    private List<MentorExpertise> expertiseList = new ArrayList<>();

    /** Set only by administrators (MentorApprovalService). Never read from a request body. */
    @Enumerated(EnumType.STRING)
    @Column(name = "approval_status", nullable = false)
    private MentorApprovalStatus approvalStatus = MentorApprovalStatus.PENDING;

    @Column(name = "reviewed_by")
    private UUID reviewedBy;

    @Column(name = "reviewed_at")
    private OffsetDateTime reviewedAt;

    @Column(name = "review_note")
    private String reviewNote;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public HumanMentorProfile() {}

    public HumanMentorProfile(UUID userId, String headline, String bio, String company, String role, Integer yearsExperience) {
        this.id = UUID.randomUUID();
        this.userId = userId;
        this.headline = headline;
        this.bio = bio;
        this.company = company;
        this.role = role;
        this.yearsExperience = yearsExperience != null ? yearsExperience : 0;
        this.isPublished = false;
        this.schedulingProvider = "CALENDLY";
        this.schedulingConnected = false;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = OffsetDateTime.now();
    }

    public MentorApprovalStatus getApprovalStatus() { return approvalStatus; }
    public UUID getReviewedBy() { return reviewedBy; }
    public OffsetDateTime getReviewedAt() { return reviewedAt; }
    public String getReviewNote() { return reviewNote; }
    public boolean isApproved() { return approvalStatus == MentorApprovalStatus.APPROVED; }

    /** Administrator decision. */
    public void review(MentorApprovalStatus status, UUID reviewer, String note) {
        this.approvalStatus = status;
        this.reviewedBy = reviewer;
        this.reviewedAt = OffsetDateTime.now();
        this.reviewNote = note;
    }

    /** The owner changed something an administrator vouched for: back to review (not for SUSPENDED). */
    public void requireReapproval() {
        if (approvalStatus == MentorApprovalStatus.APPROVED || approvalStatus == MentorApprovalStatus.REJECTED) {
            this.approvalStatus = MentorApprovalStatus.PENDING;
        }
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public String getHeadline() { return headline; }
    public String getBio() { return bio; }
    public String getCompany() { return company; }
    public String getRole() { return role; }
    public Integer getYearsExperience() { return yearsExperience; }
    public Boolean getPublished() { return isPublished; }
    public String getSchedulingProvider() { return schedulingProvider; }
    public String getCalendlyUrl() { return calendlyUrl; }
    public String getCalendlyUserUri() { return calendlyUserUri; }
    public Boolean getSchedulingConnected() { return schedulingConnected; }
    public List<MentorExpertise> getExpertiseList() { return expertiseList; }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    public void setHeadline(String headline) { this.headline = headline; }
    public void setBio(String bio) { this.bio = bio; }
    public void setCompany(String company) { this.company = company; }
    public void setRole(String role) { this.role = role; }
    public void setYearsExperience(Integer yearsExperience) { this.yearsExperience = yearsExperience; }
    public void setPublished(Boolean published) { isPublished = published; }
    public void setSchedulingProvider(String schedulingProvider) { this.schedulingProvider = schedulingProvider; }
    public void setCalendlyUrl(String calendlyUrl) { this.calendlyUrl = calendlyUrl; }
    public void setCalendlyUserUri(String calendlyUserUri) { this.calendlyUserUri = calendlyUserUri; }
    public void setSchedulingConnected(Boolean schedulingConnected) { this.schedulingConnected = schedulingConnected; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }

    /** Price per session in minor units (kobo); null or 0 means sessions are free (V43). */
    @Column(name = "session_price_minor")
    private Long sessionPriceMinor;

    @Column(name = "session_currency")
    private String sessionCurrency;

    public Long getSessionPriceMinor() { return sessionPriceMinor; }
    public String getSessionCurrency() { return sessionCurrency; }
    public boolean isPaid() { return sessionPriceMinor != null && sessionPriceMinor > 0; }

    public void setSessionPrice(Long priceMinor, String currency) {
        this.sessionPriceMinor = priceMinor == null || priceMinor <= 0 ? null : priceMinor;
        this.sessionCurrency = this.sessionPriceMinor == null ? null : currency;
    }

    public boolean canAcceptBookings() {
        return isApproved() && Boolean.TRUE.equals(isPublished) && Boolean.TRUE.equals(schedulingConnected)
                && calendlyUrl != null && !calendlyUrl.isBlank();
    }
}

package com.orvix.api.mentorship.entity;

import jakarta.persistence.*;
import java.time.OffsetDateTime;
import java.util.UUID;

@Entity
@Table(name = "booked_mentor_sessions")
public class BookedMentorSession {

    @Id
    private UUID id;

    @Column(name = "engineer_id", nullable = false)
    private UUID engineerId;

    @Column(name = "mentor_id", nullable = false)
    private UUID mentorId;

    @Column(name = "booking_provider", nullable = false)
    private String bookingProvider = "CALENDLY";

    @Column(name = "external_booking_id", unique = true)
    private String externalBookingId;

    @Column(nullable = false)
    private String topic;

    @Column(columnDefinition = "TEXT")
    private String context;

    @Column(name = "experience_id")
    private UUID experienceId;

    @Column(name = "scheduled_start", nullable = false)
    private OffsetDateTime scheduledStart;

    @Column(name = "scheduled_end", nullable = false)
    private OffsetDateTime scheduledEnd;

    @Column(nullable = false)
    private String timezone = "UTC";

    @Column(name = "meeting_url")
    private String meetingUrl;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private SessionStatus status = SessionStatus.SCHEDULED;

    @Column(name = "meet_room_name")
    private String meetRoomName;

    @Column(name = "meet_joined_at")
    private OffsetDateTime meetJoinedAt;

    @Column(name = "meet_provider")
    private String meetProvider = "LIVEKIT";

    @Column(name = "meeting_started_at")
    private OffsetDateTime meetingStartedAt;

    @Column(name = "meeting_ended_at")
    private OffsetDateTime meetingEndedAt;

    @Column(name = "meet_locked", nullable = false)
    private boolean meetLocked = false;

    /** Optimistic lock: concurrent writers to the same session fail instead of overwriting each other. */
    @Version
    private Long version;

    public Long getVersion() { return version; }

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt;

    public BookedMentorSession() {}

    public BookedMentorSession(UUID engineerId, UUID mentorId, String bookingProvider, String externalBookingId,
                               String topic, String context, UUID experienceId,
                               OffsetDateTime scheduledStart, OffsetDateTime scheduledEnd,
                               String timezone, String meetingUrl, SessionStatus status) {
        this.id = UUID.randomUUID();
        this.engineerId = engineerId;
        this.mentorId = mentorId;
        this.bookingProvider = bookingProvider != null ? bookingProvider : "CALENDLY";
        this.externalBookingId = externalBookingId;
        this.topic = topic;
        this.context = context;
        this.experienceId = experienceId;
        this.scheduledStart = scheduledStart;
        this.scheduledEnd = scheduledEnd;
        this.timezone = timezone != null ? timezone : "UTC";
        this.meetingUrl = meetingUrl;
        this.status = status != null ? status : SessionStatus.SCHEDULED;
        this.createdAt = OffsetDateTime.now();
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getId() { return id; }
    public UUID getEngineerId() { return engineerId; }
    public UUID getMentorId() { return mentorId; }
    public String getBookingProvider() { return bookingProvider; }
    public String getExternalBookingId() { return externalBookingId; }
    public String getTopic() { return topic; }
    public String getContext() { return context; }
    public UUID getExperienceId() { return experienceId; }
    public OffsetDateTime getScheduledStart() { return scheduledStart; }
    public OffsetDateTime getScheduledEnd() { return scheduledEnd; }
    public String getTimezone() { return timezone; }
    public String getMeetingUrl() { return meetingUrl; }
    public SessionStatus getStatus() { return status; }

    public enum PaymentStatus { NONE, AWAITING, PAID, REFUNDED, REFUND_FAILED, EXPIRED }

    /** Price and payment state of a paid session (V43); NONE for free sessions. */
    @Column(name = "price_minor")
    private Long priceMinor;

    @Column(name = "currency")
    private String currency;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_status", nullable = false)
    private PaymentStatus paymentStatus = PaymentStatus.NONE;

    @Column(name = "payment_reference")
    private String paymentReference;

    @Column(name = "payment_url")
    private String paymentUrl;

    @Column(name = "payment_due_by")
    private OffsetDateTime paymentDueBy;

    public Long getPriceMinor() { return priceMinor; }
    public String getCurrency() { return currency; }
    public PaymentStatus getPaymentStatus() { return paymentStatus; }
    public void setPaymentStatus(PaymentStatus paymentStatus) { this.paymentStatus = paymentStatus; }
    public String getPaymentReference() { return paymentReference; }
    public String getPaymentUrl() { return paymentUrl; }
    public OffsetDateTime getPaymentDueBy() { return paymentDueBy; }

    /** Marks a new booking as waiting for payment until {@code dueBy}. */
    public void awaitPayment(long priceMinor, String currency, OffsetDateTime dueBy) {
        this.priceMinor = priceMinor;
        this.currency = currency;
        this.paymentStatus = PaymentStatus.AWAITING;
        this.paymentDueBy = dueBy;
        this.status = SessionStatus.PENDING;
    }

    public void setPaymentCheckout(String reference, String url) {
        this.paymentReference = reference;
        this.paymentUrl = url;
    }

    /** Awaiting payment and not lapsed: the booking still holds its slot. */
    public boolean awaitingPayment() {
        return paymentStatus == PaymentStatus.AWAITING;
    }
    public OffsetDateTime getCreatedAt() { return createdAt; }
    public OffsetDateTime getUpdatedAt() { return updatedAt; }

    public String getMeetRoomName() { return meetRoomName; }
    public OffsetDateTime getMeetJoinedAt() { return meetJoinedAt; }
    public String getMeetProvider() { return meetProvider; }
    public OffsetDateTime getMeetingStartedAt() { return meetingStartedAt; }
    public OffsetDateTime getMeetingEndedAt() { return meetingEndedAt; }
    public boolean isMeetLocked() { return meetLocked; }
    public void setMeetLocked(boolean meetLocked) { this.meetLocked = meetLocked; }

    public void setMeetRoomName(String meetRoomName) { this.meetRoomName = meetRoomName; }
    public void setMeetJoinedAt(OffsetDateTime meetJoinedAt) { this.meetJoinedAt = meetJoinedAt; }
    public void setMeetProvider(String meetProvider) { this.meetProvider = meetProvider; }
    public void setMeetingStartedAt(OffsetDateTime meetingStartedAt) { this.meetingStartedAt = meetingStartedAt; }
    public void setMeetingEndedAt(OffsetDateTime meetingEndedAt) { this.meetingEndedAt = meetingEndedAt; }

    public void setExternalBookingId(String externalBookingId) { this.externalBookingId = externalBookingId; }
    public void setTopic(String topic) { this.topic = topic; }
    public void setContext(String context) { this.context = context; }
    public void setScheduledStart(OffsetDateTime scheduledStart) { this.scheduledStart = scheduledStart; }
    public void setScheduledEnd(OffsetDateTime scheduledEnd) { this.scheduledEnd = scheduledEnd; }
    public void setTimezone(String timezone) { this.timezone = timezone; }
    public void setMeetingUrl(String meetingUrl) { this.meetingUrl = meetingUrl; }
    public void setStatus(SessionStatus status) { this.status = status; }
    public void setUpdatedAt(OffsetDateTime updatedAt) { this.updatedAt = updatedAt; }
}

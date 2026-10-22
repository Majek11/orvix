package com.orvix.api.mentorship.dto;

import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.SessionStatus;

import java.time.OffsetDateTime;
import java.util.UUID;

public record BookedSessionResponse(
        UUID id,
        UUID engineerId,
        String engineerName,
        UUID mentorId,
        String mentorName,
        String bookingProvider,
        String externalBookingId,
        String topic,
        String context,
        UUID experienceId,
        String experienceTitle,
        OffsetDateTime scheduledStart,
        OffsetDateTime scheduledEnd,
        String timezone,
        String meetingUrl,
        SessionStatus status,
        boolean canJoin,
        OffsetDateTime createdAt,
        /** Price in minor units (kobo) for paid sessions, else null. */
        Long priceMinor,
        String currency,
        /** NONE, AWAITING, PAID, REFUNDED, REFUND_FAILED or EXPIRED. */
        String paymentStatus,
        /** Where the engineer pays, while the booking awaits payment (engineer's view only). */
        String paymentUrl
) {
    public static BookedSessionResponse from(BookedMentorSession session, String engineerName, String mentorName, String experienceTitle, UUID currentUserId) {
        boolean isParticipant = currentUserId.equals(session.getEngineerId()) || currentUserId.equals(session.getMentorId());
        String visibleMeetingUrl = isParticipant ? session.getMeetingUrl() : null;

        return new BookedSessionResponse(
                session.getId(),
                session.getEngineerId(),
                engineerName,
                session.getMentorId(),
                mentorName,
                session.getBookingProvider(),
                session.getExternalBookingId(),
                session.getTopic(),
                session.getContext(),
                session.getExperienceId(),
                experienceTitle,
                session.getScheduledStart(),
                session.getScheduledEnd(),
                session.getTimezone(),
                visibleMeetingUrl,
                session.getStatus(),
                visibleMeetingUrl != null && !visibleMeetingUrl.isBlank() && session.getStatus() == SessionStatus.SCHEDULED,
                session.getCreatedAt(),
                session.getPriceMinor(),
                session.getCurrency(),
                session.getPaymentStatus().name(),
                session.awaitingPayment() && currentUserId.equals(session.getEngineerId()) ? session.getPaymentUrl() : null
        );
    }
}

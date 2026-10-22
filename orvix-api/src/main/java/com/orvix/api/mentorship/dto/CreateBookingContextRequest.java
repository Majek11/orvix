package com.orvix.api.mentorship.dto;

import java.time.OffsetDateTime;
import java.util.UUID;

/**
 * A booking request from the engineer. The engineer chooses the time they booked on the mentor's
 * calendar; the meeting link and external booking id are set by the server, never by the client.
 *
 * @param bookingReference random UUID the client also put in the calendar link (utm_content), so a
 *                         signed Calendly webhook can attach the real booking to this session
 */
public record CreateBookingContextRequest(
        String topic,
        String context,
        UUID experienceId,
        UUID bookingReference,
        OffsetDateTime scheduledStart,
        OffsetDateTime scheduledEnd,
        String timezone
) {}

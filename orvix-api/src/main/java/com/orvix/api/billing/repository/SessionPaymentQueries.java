package com.orvix.api.billing.repository;

import com.orvix.api.mentorship.entity.BookedMentorSession;
import org.springframework.data.repository.Repository;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/**
 * Billing's own queries on booked sessions, kept out of BookedMentorSessionRepository (which several
 * unit tests implement by hand).
 */
public interface SessionPaymentQueries extends Repository<BookedMentorSession, UUID> {
    List<BookedMentorSession> findTop100ByPaymentStatusAndPaymentDueByBefore(BookedMentorSession.PaymentStatus status,
                                                                             OffsetDateTime before);
}

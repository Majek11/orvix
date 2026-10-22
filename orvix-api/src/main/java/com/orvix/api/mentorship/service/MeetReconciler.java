package com.orvix.api.mentorship.service;

import com.orvix.api.mentorship.repository.BookedMentorSessionRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.OffsetDateTime;

/**
 * Periodically reconciles live LiveKit rooms with the database (OrvixMeetService.reconcileRoom).
 *
 * <p>Webhooks evict a stale-token join within seconds; this is the safety net when a webhook is
 * lost, delayed, or cannot reach the API (e.g. LiveKit Cloud with a local API). Worst case, an
 * unauthorised participant stays connected for one interval ({@code orvix.meet.reconcile-interval},
 * default 60 s). Only active with a real provider.
 */
@Component
@ConditionalOnProperty(name = "orvix.meet.provider", havingValue = "livekit")
public class MeetReconciler {

    private static final Logger log = LoggerFactory.getLogger(MeetReconciler.class);

    private final BookedMentorSessionRepository sessionRepository;
    private final OrvixMeetService meetService;

    public MeetReconciler(BookedMentorSessionRepository sessionRepository, OrvixMeetService meetService) {
        this.sessionRepository = sessionRepository;
        this.meetService = meetService;
    }

    @Scheduled(fixedDelayString = "${orvix.meet.reconcile-interval:60s}", initialDelayString = "${orvix.meet.reconcile-interval:60s}")
    public void reconcile() {
        OffsetDateTime now = OffsetDateTime.now();
        int actions = 0;
        for (var session : sessionRepository.findMeetingsToReconcile(now.minusHours(12), now.minusHours(1))) {
            try {
                actions += meetService.reconcileRoom(session.getId());
            } catch (RuntimeException e) {
                log.warn("[Meet] Reconcile failed for session {}: {}", session.getId(), e.getMessage());
            }
        }
        if (actions > 0) log.info("[Meet] Reconcile pass: {} corrective action(s)", actions);
    }
}

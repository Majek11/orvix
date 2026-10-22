package com.orvix.api.billing.service;

import com.orvix.api.billing.entity.Subscription;
import com.orvix.api.billing.repository.SubscriptionRepository;
import com.orvix.api.incident.entity.Incident;
import com.orvix.api.incident.repository.IncidentRepository;
import com.orvix.api.simulation.catalog.repository.CompanyEnrollmentRepository;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import java.util.Comparator;
import java.util.UUID;

/**
 * What a user may use. Free: the first company they work in and a small monthly AI mentor allowance.
 * Pro: every company and a large allowance. Before the paywall is enforced everyone is unrestricted.
 */
@Service
public class EntitlementService {

    public enum Tier { UNRESTRICTED, FREE, PRO }

    private final BillingSettings settings;
    private final SubscriptionRepository subscriptionRepository;
    private final CompanyEnrollmentRepository enrollmentRepository;
    private final IncidentRepository incidentRepository;

    public EntitlementService(BillingSettings settings, SubscriptionRepository subscriptionRepository,
                              CompanyEnrollmentRepository enrollmentRepository, IncidentRepository incidentRepository) {
        this.settings = settings;
        this.subscriptionRepository = subscriptionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.incidentRepository = incidentRepository;
    }

    public boolean isPro(UUID userId) {
        OffsetDateTime now = OffsetDateTime.now();
        return subscriptionRepository.findByUserId(userId).map(s -> s.isPro(now)).orElse(false);
    }

    public Tier tier(UUID userId) {
        if (isPro(userId)) return Tier.PRO;
        return settings.enforced(OffsetDateTime.now()) ? Tier.FREE : Tier.UNRESTRICTED;
    }

    public int mentorRepliesPerMonth(UUID userId) {
        return switch (tier(userId)) {
            case PRO -> settings.proMentorReplies();
            case FREE -> settings.freeMentorReplies();
            case UNRESTRICTED -> settings.unrestrictedMentorReplies();
        };
    }

    /**
     * The one company a Free user works in: the company they enrolled in, otherwise the company of
     * their first incident, otherwise none yet (the first one they open becomes it).
     */
    public UUID freeCompany(UUID userId) {
        return enrollmentRepository.findByUserId(userId).map(e -> e.getCompanyId())
                .orElseGet(() -> incidentRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                        .min(Comparator.comparing(Incident::getCreatedAt))
                        .map(Incident::getCompanyId)
                        .orElse(null));
    }

    public boolean canWorkInCompany(UUID userId, UUID companyId) {
        if (tier(userId) != Tier.FREE) return true;
        UUID free = freeCompany(userId);
        return free == null || free.equals(companyId);
    }

    /** @throws PlanRequiredException if a Free user tries to start work in a second company */
    public void requireCompanyAccess(UUID userId, UUID companyId) {
        if (!canWorkInCompany(userId, companyId)) {
            throw new PlanRequiredException("Free accounts work in one company. Upgrade to Pro to work in every company.");
        }
    }

    public int proMentorReplies() {
        return settings.proMentorReplies();
    }

    Subscription subscription(UUID userId) {
        return subscriptionRepository.findByUserId(userId).orElse(null);
    }
}

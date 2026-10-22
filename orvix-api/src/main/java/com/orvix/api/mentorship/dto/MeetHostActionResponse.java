package com.orvix.api.mentorship.dto;

/**
 * Outcome of a host control.
 *
 * @param saved always true when returned: the decision is persisted and enforced at every future
 *              token issuance and provider join
 * @param providerApplied whether the media server also applied it to the live room right now
 *                        (false when no provider is configured, the participant is not connected
 *                        and nothing needed doing, or the provider call failed)
 * @param message user-facing summary, honest about what was and was not enforced live
 */
public record MeetHostActionResponse(String action, boolean saved, boolean providerApplied, String message) {}

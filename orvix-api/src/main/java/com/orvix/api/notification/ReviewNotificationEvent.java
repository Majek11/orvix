package com.orvix.api.notification;

import java.util.UUID;

/**
 * Published when someone reviews an engineer's work. Sent as an email after the transaction commits.
 *
 * @param recipientUserId the engineer whose work was reviewed
 * @param subject         email subject, e.g. "Changes requested on your pull request"
 * @param headline        one sentence saying what happened
 * @param snippet         the most useful part of the feedback (may be null)
 * @param path            app path to open, e.g. "/journey/workspace/pull-request"
 */
public record ReviewNotificationEvent(UUID recipientUserId, String subject, String headline, String snippet, String path) {
}

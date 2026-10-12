package com.orvix.api.today;

import java.time.OffsetDateTime;
import java.util.List;

/** Everything the "Today" screen needs in one payload. Fields are null when there is nothing to show. */
public record TodayResponse(
        NextAction nextAction,
        List<InReviewItem> inReview,
        LatestFeedback latestFeedback
) {
    /** The single most important thing to do next. kind: INCIDENT | REVISION | ASSIGNMENT | SCENARIO. */
    public record NextAction(String kind, String title, String detail, String href, String cta) {}

    /** Work the engineer has submitted that is waiting on a reviewer. kind: PULL_REQUEST | DECISION | SUBMISSION. */
    public record InReviewItem(String kind, String title, OffsetDateTime since, String href) {}

    /** The most recent review the engineer received, reduced to one point to act on. */
    public record LatestFeedback(String kind, String title, String verdict, String improvement,
                                 OffsetDateTime reviewedAt, String href) {}
}

package com.orvix.api.mentor.dto;

import java.time.OffsetDateTime;

/** {@code limit} is null when replies are unlimited. */
public record MentorQuotaResponse(boolean available, long used, Integer limit, OffsetDateTime resetsAt) {}

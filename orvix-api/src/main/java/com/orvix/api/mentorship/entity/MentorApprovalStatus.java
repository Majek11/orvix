package com.orvix.api.mentorship.entity;

/** Curation state of a mentor profile. Only APPROVED profiles are discoverable or bookable. */
public enum MentorApprovalStatus {
    /** New or changed in a way that needs review. Visible only to the owner and administrators. */
    PENDING,
    APPROVED,
    /** Not accepted; editing the profile resubmits it (back to PENDING). */
    REJECTED,
    /** Withdrawn by an administrator; only an administrator can reinstate it. */
    SUSPENDED
}

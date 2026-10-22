package com.orvix.api.mentor.dto;

import java.util.List;

/** A question to the incident mentor, with the conversation so far as the incident page shows it. */
public record IncidentMentorRequest(String prompt, List<Message> history) {
    /** {@code role} is "user" (the engineer) or "mentor". */
    public record Message(String role, String text) {}
}

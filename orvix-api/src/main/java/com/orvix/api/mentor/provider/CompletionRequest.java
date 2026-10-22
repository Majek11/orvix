package com.orvix.api.mentor.provider;

import java.util.List;

/**
 * One mentor turn for the model.
 *
 * <p>{@code instructions} are the same for every engineer and every session, and {@code context}
 * stays the same for the whole session (until the engineer pushes new code or a review lands), so a
 * provider can cache both. {@code turns} is the conversation in order: it starts with and ends on an
 * engineer turn.
 */
public record CompletionRequest(
    String instructions,
    String context,
    List<Turn> turns,
    int maxTokens
) {
    public enum Role { ENGINEER, MENTOR }

    public record Turn(Role role, String text) {}

    /** The text of the final engineer turn (what the mentor is answering). */
    public String lastEngineerText() {
        return turns.isEmpty() ? "" : turns.get(turns.size() - 1).text();
    }
}

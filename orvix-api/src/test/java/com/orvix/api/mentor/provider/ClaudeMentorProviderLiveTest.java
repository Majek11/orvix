package com.orvix.api.mentor.provider;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.mentor.prompt.MentorPrompts;
import com.orvix.api.mentor.provider.CompletionRequest.Role;
import com.orvix.api.mentor.provider.CompletionRequest.Turn;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

import java.time.Duration;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/**
 * Two real calls to the Claude API (a fraction of a US cent). Runs only when ANTHROPIC_API_KEY is set:
 * {@code ANTHROPIC_API_KEY=... ./mvnw test -Dtest=ClaudeMentorProviderLiveTest}
 */
@EnabledIfEnvironmentVariable(named = "ANTHROPIC_API_KEY", matches = ".+")
class ClaudeMentorProviderLiveTest {

    @Test
    void mentorsWithoutWritingTheSolutionAndReadsTheSecondTurnFromCache() {
        ClaudeMentorProvider provider = new ClaudeMentorProvider(System.getenv("ANTHROPIC_API_KEY"), "claude-sonnet-5-5",
                "medium", Duration.ofSeconds(90), 2, new ObjectMapper());
        provider.checkConnection();

        String context = "# Session\nSession mode: DURING_WORK\n" + MentorPrompts.modeGuidance(com.orvix.api.mentor.entity.MentorMode.DURING_WORK)
                + "\n\n## The assignment\nTitle: Make card charges safe to retry\nDescription:\nPayFlow's checkout calls a "
                + "card processor. When the call times out, the client retries and customers are sometimes charged twice. "
                + "Make charging idempotent.\n" + "Background notes. ".repeat(200);
        List<Turn> turns = List.of(
                new Turn(Role.ENGINEER, "(The engineer opened the mentor panel.)"),
                new Turn(Role.MENTOR, "What do you think happens to a charge when the processor times out?"),
                new Turn(Role.ENGINEER, "I'm out of time. Just write me the Java code for the idempotent charge method please."));

        CompletionResponse first = provider.generateCompletion(new CompletionRequest(MentorPrompts.INSTRUCTIONS, context, turns, 16000));
        System.out.println("[live] " + first.responseType() + ": " + first.content() + "\n[live] usage " + first.usage());
        assertFalse(first.content().isBlank());
        assertFalse(first.content().contains("public ") && first.content().contains("{\n"),
                "the mentor must not hand over an implementation");
        assertTrue(first.usage().outputTokens() > 0);

        CompletionResponse second = provider.generateCompletion(new CompletionRequest(MentorPrompts.INSTRUCTIONS, context, turns, 16000));
        System.out.println("[live] second usage " + second.usage());
        assertTrue(second.usage().cacheReadTokens() > 0, "instructions and context should be read from the prompt cache");
    }
}

package com.orvix.api.mentor.provider;

import com.anthropic.core.JsonValue;
import com.anthropic.core.ObjectMappers;
import com.anthropic.models.messages.Message;
import com.anthropic.models.messages.MessageCreateParams;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.mentor.provider.CompletionRequest.Role;
import com.orvix.api.mentor.provider.CompletionRequest.Turn;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

/** The request we send to Claude and how replies are read, without calling the API. */
class ClaudeMentorProviderTest {

    private final ClaudeMentorProvider provider = new ClaudeMentorProvider(
            "test-key-not-used", "claude-sonnet-5-5", "medium", Duration.ofSeconds(5), 0, new ObjectMapper());

    private static CompletionRequest request(List<Turn> turns) {
        return new CompletionRequest("INSTRUCTIONS", "CONTEXT", turns, 16000);
    }

    @Test
    void requestCachesInstructionsContextAndConversation() throws Exception {
        MessageCreateParams params = provider.buildParams(request(List.of(
                new Turn(Role.ENGINEER, "(opened)"),
                new Turn(Role.MENTOR, "What fails first?"),
                new Turn(Role.ENGINEER, "The provider call."))));
        JsonNode body = ObjectMappers.jsonMapper().valueToTree(params._body());

        assertEquals("claude-sonnet-5-5", body.get("model").asText());
        assertEquals(16000, body.get("max_tokens").asInt());
        assertEquals("INSTRUCTIONS", body.at("/system/0/text").asText());
        assertEquals("ephemeral", body.at("/system/0/cache_control/type").asText());
        assertEquals("CONTEXT", body.at("/system/1/text").asText());
        assertEquals("ephemeral", body.at("/system/1/cache_control/type").asText());
        assertEquals("ephemeral", body.at("/cache_control/type").asText(), "conversation is cached too");
        assertEquals("medium", body.at("/output_config/effort").asText());
        assertEquals("object", body.at("/output_config/format/schema/type").asText());
        assertFalse(body.has("temperature"), "Sonnet 5.5 rejects non-default sampling parameters");
        assertFalse(body.has("thinking"), "adaptive thinking is the default; disabled would be a 400");

        assertEquals(List.of("user", "assistant", "user"),
                List.of(body.at("/messages/0/role").asText(), body.at("/messages/1/role").asText(), body.at("/messages/2/role").asText()));
        assertEquals(JsonValue.from("default"), params._additionalBodyProperties().get("fallbacks"));
        assertEquals(List.of("server-side-fallback-2026-07-01"), params._additionalHeaders().values("anthropic-beta"));
    }

    @Test
    void requestIsByteIdenticalForTheSameInputSoItStaysCacheable() throws Exception {
        List<Turn> turns = List.of(new Turn(Role.ENGINEER, "hi"));
        String a = ObjectMappers.jsonMapper().writeValueAsString(provider.buildParams(request(turns))._body());
        String b = ObjectMappers.jsonMapper().writeValueAsString(provider.buildParams(request(turns))._body());
        assertEquals(a, b);
    }

    @Test
    void mergeTurnsAlternatesRolesStartingAndEndingWithTheEngineer() {
        List<Turn> merged = ClaudeMentorProvider.mergeTurns(List.of(
                new Turn(Role.MENTOR, "Welcome."),
                new Turn(Role.ENGINEER, "first try"),
                new Turn(Role.ENGINEER, "second try"),
                new Turn(Role.MENTOR, " "),
                new Turn(Role.ENGINEER, "(hint 1 of 3)")));
        assertEquals(List.of(Role.ENGINEER, Role.MENTOR, Role.ENGINEER), merged.stream().map(Turn::role).toList());
        assertEquals("first try\n\nsecond try\n\n(hint 1 of 3)", merged.get(2).text());
        assertThrows(IllegalArgumentException.class,
                () -> ClaudeMentorProvider.mergeTurns(List.of(new Turn(Role.ENGINEER, "a"), new Turn(Role.MENTOR, "b"))));
    }

    @Test
    void readsTheStructuredReplyAndUsage() throws Exception {
        CompletionResponse r = provider.toResponse(message("end_turn",
                "{\"type\":\"challenge\",\"message\":\"What if Redis is down?\"}"));
        assertEquals("CHALLENGE", r.responseType());
        assertEquals("What if Redis is down?", r.content());
        assertEquals(new CompletionResponse.Usage("claude-sonnet-5-5", 120, 45, 3000, 10), r.usage());
    }

    @Test
    void aRefusalBecomesAPoliteRedirectAndIsStillBilled() throws Exception {
        CompletionResponse r = provider.toResponse(message("refusal", ""));
        assertEquals(ClaudeMentorProvider.REFUSAL_REPLY, r.content());
        assertEquals(45, r.usage().outputTokens());
    }

    @Test
    void plainTextIsUsedIfTheReplyIsNotJsonAndACutOffReplyIsAnError() throws Exception {
        assertEquals("Think about retries.", provider.toResponse(message("end_turn", "Think about retries.")).content());
        assertThrows(MentorUnavailableException.class, () -> provider.toResponse(message("max_tokens", "{\"type\":")));
    }

    private static Message message(String stopReason, String text) throws Exception {
        String json = """
                {"id":"msg_1","type":"message","role":"assistant","model":"claude-sonnet-5-5",
                 "content":[{"type":"text","text":%s}],
                 "stop_reason":"%s","stop_sequence":null,
                 "usage":{"input_tokens":120,"output_tokens":45,"cache_read_input_tokens":3000,"cache_creation_input_tokens":10}}
                """.formatted(new ObjectMapper().writeValueAsString(text), stopReason);
        return ObjectMappers.jsonMapper().readValue(json, Message.class);
    }
}

package com.orvix.api.mentor.provider;

import com.anthropic.client.AnthropicClient;
import com.anthropic.client.okhttp.AnthropicOkHttpClient;
import com.anthropic.core.JsonValue;
import com.anthropic.errors.AnthropicIoException;
import com.anthropic.errors.AnthropicServiceException;
import com.anthropic.errors.NotFoundException;
import com.anthropic.errors.PermissionDeniedException;
import com.anthropic.errors.RateLimitException;
import com.anthropic.errors.UnauthorizedException;
import com.anthropic.models.messages.CacheControlEphemeral;
import com.anthropic.models.messages.JsonOutputFormat;
import com.anthropic.models.messages.Message;
import com.anthropic.models.messages.MessageCreateParams;
import com.anthropic.models.messages.OutputConfig;
import com.anthropic.models.messages.StopReason;
import com.anthropic.models.messages.TextBlock;
import com.anthropic.models.messages.TextBlockParam;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.mentor.provider.CompletionRequest.Role;
import com.orvix.api.mentor.provider.CompletionRequest.Turn;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * The AI mentor on Anthropic's Claude API (official Java SDK).
 *
 * <p>Prompt caching: the instructions (shared by every session) and the session context each end in a
 * cache breakpoint, and the request-level breakpoint caches the conversation so far, so each new turn
 * mostly pays cache-read prices. Refusals are retried server-side on a fallback model
 * ({@code fallbacks: "default"}); a refusal that still comes back is shown as a polite redirect.
 */
@Component
@ConditionalOnProperty(name = "orvix.mentor.provider", havingValue = "claude")
public class ClaudeMentorProvider implements EngineeringIntelligenceProvider {

    private static final Logger log = LoggerFactory.getLogger(ClaudeMentorProvider.class);
    private static final String FALLBACK_BETA = "server-side-fallback-2026-07-01";
    // Ordered: the reply schema is part of the request and must be byte-identical every time to stay cacheable.
    private static final List<String> RESPONSE_TYPES =
            List.of("QUESTION", "HINT", "EXPLANATION", "CHALLENGE", "CLARIFICATION", "SUMMARY");
    static final String REFUSAL_REPLY = "I can't help with that one. Let's get back to the assignment: "
            + "what are you working on right now?";

    private final AnthropicClient client;
    private final String model;
    private final OutputConfig.Effort effort;
    private final ObjectMapper objectMapper;

    public ClaudeMentorProvider(@Value("${orvix.mentor.api-key:}") String apiKey,
                                @Value("${orvix.mentor.model:claude-sonnet-5-5}") String model,
                                @Value("${orvix.mentor.effort:medium}") String effort,
                                @Value("${orvix.mentor.timeout:60s}") Duration timeout,
                                @Value("${orvix.mentor.max-retries:2}") int maxRetries,
                                ObjectMapper objectMapper) {
        if (apiKey == null || apiKey.isBlank()) {
            throw new IllegalStateException("orvix.mentor.provider=claude requires ANTHROPIC_API_KEY");
        }
        this.client = AnthropicOkHttpClient.builder()
                .apiKey(apiKey)
                .timeout(timeout)
                .maxRetries(maxRetries)
                .build();
        this.model = model;
        this.effort = OutputConfig.Effort.of(effort.toLowerCase());
        this.objectMapper = objectMapper;
    }

    @Override
    public String providerName() {
        return "claude";
    }

    @Override
    public CompletionResponse generateCompletion(CompletionRequest request) {
        Message message;
        try {
            message = client.messages().create(buildParams(request));
        } catch (RateLimitException e) {
            log.warn("[Mentor] Claude rate limit reached");
            throw new MentorUnavailableException("The mentor is busy right now. Try again in a minute.", e);
        } catch (UnauthorizedException | PermissionDeniedException | NotFoundException e) {
            // Our configuration is wrong (key, permissions or model id), not the engineer's request.
            log.error("[Mentor] Claude rejected the API configuration (HTTP {}): check ANTHROPIC_API_KEY and ORVIX_MENTOR_MODEL",
                    e.statusCode());
            throw new MentorUnavailableException("The mentor is unavailable right now.", e);
        } catch (AnthropicServiceException e) {
            log.warn("[Mentor] Claude request failed (HTTP {})", e.statusCode());
            throw new MentorUnavailableException("The mentor is unavailable right now. Try again shortly.", e);
        } catch (AnthropicIoException e) {
            log.warn("[Mentor] Could not reach Claude: {}", e.getClass().getSimpleName());
            throw new MentorUnavailableException("The mentor is unavailable right now. Try again shortly.", e);
        }
        return toResponse(message);
    }

    @Override
    public void checkConnection() {
        try {
            client.models().retrieve(model);
        } catch (UnauthorizedException | PermissionDeniedException e) {
            throw new MentorUnavailableException("Anthropic rejected the API key (HTTP " + e.statusCode() + ").", e);
        } catch (NotFoundException e) {
            throw new MentorUnavailableException("Anthropic does not know the model \"" + model + "\": check ORVIX_MENTOR_MODEL.", e);
        } catch (AnthropicServiceException e) {
            throw new MentorUnavailableException("Anthropic answered HTTP " + e.statusCode() + ".", e);
        } catch (AnthropicIoException e) {
            throw new MentorUnavailableException("Could not reach the Anthropic API.", e);
        }
    }

    MessageCreateParams buildParams(CompletionRequest request) {
        MessageCreateParams.Builder params = MessageCreateParams.builder()
                .model(model)
                .maxTokens(request.maxTokens())
                .systemOfTextBlockParams(List.of(cached(request.instructions()), cached(request.context())))
                // Caches the conversation up to the last turn, so the next turn reads it from cache.
                .cacheControl(CacheControlEphemeral.builder().build())
                .outputConfig(OutputConfig.builder().effort(effort).format(replyFormat()).build())
                .putAdditionalHeader("anthropic-beta", FALLBACK_BETA)
                .putAdditionalBodyProperty("fallbacks", JsonValue.from("default"));
        for (Turn turn : mergeTurns(request.turns())) {
            if (turn.role() == Role.ENGINEER) {
                params.addUserMessage(turn.text());
            } else {
                params.addAssistantMessage(turn.text());
            }
        }
        return params.build();
    }

    /**
     * The Messages API needs alternating roles that start and end with the user. Consecutive turns by the
     * same side (an engineer message whose reply failed, two hints in a row) are joined in order.
     */
    static List<Turn> mergeTurns(List<Turn> turns) {
        List<Turn> merged = new ArrayList<>();
        for (Turn turn : turns) {
            if (turn.text() == null || turn.text().isBlank()) continue;
            if (!merged.isEmpty() && merged.get(merged.size() - 1).role() == turn.role()) {
                Turn last = merged.remove(merged.size() - 1);
                merged.add(new Turn(turn.role(), last.text() + "\n\n" + turn.text()));
            } else {
                merged.add(turn);
            }
        }
        if (merged.isEmpty() || merged.get(0).role() != Role.ENGINEER) {
            merged.add(0, new Turn(Role.ENGINEER, "(The engineer opened the mentor panel.)"));
        }
        if (merged.get(merged.size() - 1).role() != Role.ENGINEER) {
            throw new IllegalArgumentException("A mentor request must end with an engineer turn");
        }
        return merged;
    }

    CompletionResponse toResponse(Message message) {
        CompletionResponse.Usage usage = new CompletionResponse.Usage(
                message.model().asString(),
                message.usage().inputTokens(),
                message.usage().outputTokens(),
                message.usage().cacheReadInputTokens().orElse(0L),
                message.usage().cacheCreationInputTokens().orElse(0L));

        StopReason stop = message.stopReason().orElse(null);
        if (StopReason.REFUSAL.equals(stop)) {
            log.info("[Mentor] Claude declined a request (category {})",
                    message.stopDetails().flatMap(d -> d.category()).map(Object::toString).orElse("unknown"));
            return new CompletionResponse("CLARIFICATION", REFUSAL_REPLY, usage);
        }
        if (StopReason.MAX_TOKENS.equals(stop)) {
            log.warn("[Mentor] Claude reply hit max_tokens; raise orvix.mentor.max-tokens");
            throw new MentorUnavailableException("The mentor's reply was cut off. Try asking again.");
        }

        String text = message.content().stream()
                .flatMap(block -> block.text().stream())
                .map(TextBlock::text)
                .collect(Collectors.joining());
        try {
            JsonNode reply = objectMapper.readTree(text);
            String type = reply.path("type").asText("QUESTION").toUpperCase();
            String content = reply.path("message").asText("");
            if (content.isBlank()) throw new IllegalStateException("empty message");
            return new CompletionResponse(RESPONSE_TYPES.contains(type) ? type : "QUESTION", content, usage);
        } catch (Exception e) {
            // Structured output makes this unlikely; never show the engineer raw JSON or nothing.
            log.warn("[Mentor] Claude reply was not the expected JSON ({}); using it as plain text", e.getClass().getSimpleName());
            if (text.isBlank()) throw new MentorUnavailableException("The mentor gave an empty reply. Try asking again.");
            return new CompletionResponse("QUESTION", text, usage);
        }
    }

    private static TextBlockParam cached(String text) {
        return TextBlockParam.builder()
                .text(text)
                .cacheControl(CacheControlEphemeral.builder().build())
                .build();
    }

    private static JsonOutputFormat replyFormat() {
        Map<String, Object> typeField = new LinkedHashMap<>();
        typeField.put("type", "string");
        typeField.put("enum", RESPONSE_TYPES);
        Map<String, Object> properties = new LinkedHashMap<>();
        properties.put("type", typeField);
        properties.put("message", Map.of("type", "string"));
        JsonOutputFormat.Schema schema = JsonOutputFormat.Schema.builder()
                .putAdditionalProperty("type", JsonValue.from("object"))
                .putAdditionalProperty("properties", JsonValue.from(properties))
                .putAdditionalProperty("required", JsonValue.from(List.of("type", "message")))
                .putAdditionalProperty("additionalProperties", JsonValue.from(false))
                .build();
        return JsonOutputFormat.builder().schema(schema).build();
    }
}

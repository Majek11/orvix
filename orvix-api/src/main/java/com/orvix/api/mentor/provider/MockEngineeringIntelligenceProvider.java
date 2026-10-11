package com.orvix.api.mentor.provider;

import org.springframework.context.annotation.Primary;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@Primary
public class MockEngineeringIntelligenceProvider implements EngineeringIntelligenceProvider {

    @Override
    public CompletionResponse generateCompletion(CompletionRequest request) {
        String prompt = (request.userPrompt() + " " + request.systemPrompt()).toLowerCase();

        // 1. Progressive Hint Requests
        if (prompt.contains("progressive hint request") || prompt.contains("level 1") || prompt.contains("level 2") || prompt.contains("level 3")) {
            if (prompt.contains("level 1")) {
                return new CompletionResponse(
                        "HINT 1",
                        "HINT",
                        "What happens if the external payment provider responds successfully but your application times out before reading the response?",
                        List.of("Would retrying immediately create a duplicate charge?", "What state does the transaction remain in?")
                );
            } else if (prompt.contains("level 2")) {
                return new CompletionResponse(
                        "HINT 2",
                        "HINT",
                        "Consider the key distinction between request processing completion on the remote provider and response receipt on your service.",
                        List.of("How can you guarantee at-most-once processing?", "What header or token is needed?")
                );
            } else {
                return new CompletionResponse(
                        "HINT 3",
                        "HINT",
                        "Think about idempotency keys and state reconciliation. If a request is retried with the exact same Idempotency-Key, the system should return the saved outcome without re-executing.",
                        List.of("How would you store the key before calling the provider?", "What lock mechanism prevents race conditions?")
                );
            }
        }

        // 2. Mode-Based / Socratic Responses
        if (prompt.contains("before_work") || prompt.contains("clarify")) {
            if (prompt.contains("retry") || prompt.contains("retries") || prompt.contains("fail")) {
                return new CompletionResponse(
                        "QUESTION",
                        "QUESTION",
                        "Before choosing a retry implementation, what specific categories of failures (e.g., transient network drops vs validation errors) do you believe should be retried?",
                        List.of("Would retrying a 400 Bad Request change the outcome?", "How long should the retry backoff delay be?")
                );
            }
            return new CompletionResponse(
                    "QUESTION",
                    "QUESTION",
                    "What key architectural constraints or business requirements in this assignment do you feel are most critical to preserve?",
                    List.of("How does this component interact with external systems?", "What state transitions must be atomic?")
            );
        }

        if (prompt.contains("during_work")) {
            if (prompt.contains("redis") || prompt.contains("cache")) {
                return new CompletionResponse(
                        "CHALLENGE",
                        "CHALLENGE",
                        "What consistency guarantees do you need for that retry state in Redis, and what happens if the Redis node becomes temporarily unavailable during a checkout?",
                        List.of("Can you fall back to PostgreSQL?", "What lock timeout duration is appropriate?")
                );
            }
            return new CompletionResponse(
                    "CHALLENGE",
                    "CHALLENGE",
                    "Have you considered how your proposed approach handles concurrent identical requests without causing a race condition?",
                    List.of("What happens if two requests arrive at the same millisecond?")
            );
        }

        if (prompt.contains("review_response") || prompt.contains("review comment")) {
            return new CompletionResponse(
                    "EXPLANATION",
                    "EXPLANATION",
                    "Your reviewer is asking you to distinguish transient payment provider errors from client validation errors. Retrying validation errors wastes resources and masks bug root causes.",
                    List.of("How can you structure your exception hierarchy?", "Which HTTP status codes indicate non-retryable errors?")
            );
        }

        if (prompt.contains("after_submission")) {
            return new CompletionResponse(
                    "SUMMARY",
                    "SUMMARY",
                    "You chose exponential backoff with jitter for provider calls. How does jitter help mitigate thundering herd problems during a banking rail outage recovery?",
                    List.of("What max retry count did you choose and why?")
            );
        }

        // Default Socratic Questioning
        return new CompletionResponse(
                "QUESTION",
                "QUESTION",
                "What underlying failure scenarios or system constraints are guiding your reasoning here?",
                List.of("What tradeoff are you making between latency and consistency?")
        );
    }
}

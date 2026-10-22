package com.orvix.api.mentor.provider;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;


/**
 * Scripted replies about the PayFlow payment-retry assignment, for local development and tests only.
 * Production refuses to start with it (see ProductionConfigValidator).
 */
@Component
@ConditionalOnProperty(name = "orvix.mentor.provider", havingValue = "mock")
public class MockEngineeringIntelligenceProvider implements EngineeringIntelligenceProvider {

    @Override
    public String providerName() {
        return "mock";
    }

    @Override
    public CompletionResponse generateCompletion(CompletionRequest request) {
        CompletionResponse scripted = scripted(request);
        return new CompletionResponse(scripted.responseType(), scripted.content(), CompletionResponse.Usage.none("mock"));
    }

    private CompletionResponse scripted(CompletionRequest request) {
        String turn = request.lastEngineerText().toLowerCase();
        String prompt = (turn + " " + request.context()).toLowerCase();

        // 1. Progressive Hint Requests
        if (turn.contains("hint 1 of 3") || turn.contains("hint 2 of 3") || turn.contains("hint 3 of 3")) {
            if (turn.contains("hint 1 of 3")) {
                return new CompletionResponse("HINT", "What happens if the external payment provider responds successfully but your application times out before reading the response?", null);
            } else if (turn.contains("hint 2 of 3")) {
                return new CompletionResponse("HINT", "Consider the key distinction between request processing completion on the remote provider and response receipt on your service.", null);
            } else {
                return new CompletionResponse("HINT", "Think about idempotency keys and state reconciliation. If a request is retried with the exact same Idempotency-Key, the system should return the saved outcome without re-executing.", null);
            }
        }

        // 2. Mode-Based / Socratic Responses
        if (prompt.contains("before_work") || prompt.contains("clarify")) {
            if (prompt.contains("retry") || prompt.contains("retries") || prompt.contains("fail")) {
                return new CompletionResponse("QUESTION", "Before choosing a retry implementation, what specific categories of failures (e.g., transient network drops vs validation errors) do you believe should be retried?", null);
            }
            return new CompletionResponse("QUESTION", "What key architectural constraints or business requirements in this assignment do you feel are most critical to preserve?", null);
        }

        if (prompt.contains("during_work")) {
            if (prompt.contains("redis") || prompt.contains("cache")) {
                return new CompletionResponse("CHALLENGE", "What consistency guarantees do you need for that retry state in Redis, and what happens if the Redis node becomes temporarily unavailable during a checkout?", null);
            }
            return new CompletionResponse("CHALLENGE", "Have you considered how your proposed approach handles concurrent identical requests without causing a race condition?", null);
        }

        if (prompt.contains("review_response") || prompt.contains("review comment")) {
            return new CompletionResponse("EXPLANATION", "Your reviewer is asking you to distinguish transient payment provider errors from client validation errors. Retrying validation errors wastes resources and masks bug root causes.", null);
        }

        if (prompt.contains("after_submission")) {
            return new CompletionResponse("SUMMARY", "You chose exponential backoff with jitter for provider calls. How does jitter help mitigate thundering herd problems during a banking rail outage recovery?", null);
        }

        // Default Socratic Questioning
        return new CompletionResponse("QUESTION", "What underlying failure scenarios or system constraints are guiding your reasoning here?", null);
    }
}

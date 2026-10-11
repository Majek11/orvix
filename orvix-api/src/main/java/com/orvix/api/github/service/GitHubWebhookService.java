package com.orvix.api.github.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.github.entity.GitHubPullRequestEntity;
import com.orvix.api.github.entity.ProcessedWebhook;
import com.orvix.api.github.entity.WorkRepositoryLink;
import com.orvix.api.github.entity.WorkState;
import com.orvix.api.github.repository.GitHubPullRequestRepository;
import com.orvix.api.github.repository.ProcessedWebhookRepository;
import com.orvix.api.github.repository.WorkRepositoryLinkRepository;
import com.orvix.api.simulation.assignment.entity.EngineerAssignment;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.timeline.service.TimelineService;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Arrays;
import java.util.Optional;
import java.util.UUID;

@Service
public class GitHubWebhookService {

    private final ProcessedWebhookRepository webhookRepository;
    private final GitHubPullRequestRepository pullRequestRepository;
    private final WorkRepositoryLinkRepository linkRepository;
    private final EngineerAssignmentRepository assignmentRepository;
    private final com.orvix.api.github.repository.GitHubRepositoryRepository repositoryRepository;
    private final TimelineService timelineService;
    private final ObjectMapper objectMapper;
    private final Environment environment;

    private final String webhookSecret;

    static final String DEFAULT_WEBHOOK_SECRET = "orvix-dev-webhook-secret";

    public GitHubWebhookService(ProcessedWebhookRepository webhookRepository,
                                 GitHubPullRequestRepository pullRequestRepository,
                                 WorkRepositoryLinkRepository linkRepository,
                                 EngineerAssignmentRepository assignmentRepository,
                                 com.orvix.api.github.repository.GitHubRepositoryRepository repositoryRepository,
                                 TimelineService timelineService,
                                 ObjectMapper objectMapper,
                                 Environment environment,
                                 @Value("${github.webhook-secret:orvix-dev-webhook-secret}") String webhookSecret) {
        this.webhookRepository = webhookRepository;
        this.pullRequestRepository = pullRequestRepository;
        this.linkRepository = linkRepository;
        this.assignmentRepository = assignmentRepository;
        this.repositoryRepository = repositoryRepository;
        this.timelineService = timelineService;
        this.objectMapper = objectMapper;
        this.environment = environment;
        this.webhookSecret = webhookSecret;
    }

    /** True when the webhook's repository full_name matches the repository the PR's link belongs to. */
    private boolean repositoryFullNameMatches(WorkRepositoryLink link, String repoFullName) {
        if (repoFullName == null || repoFullName.isBlank()) return false;
        return repositoryRepository.findById(link.getGithubRepositoryId())
                .map(repo -> repoFullName.equalsIgnoreCase(repo.getFullName()))
                .orElse(false);
    }

    /**
     * A production instance must never run with the public default webhook secret — otherwise any
     * attacker can forge valid HMAC signatures and drive users' work state. Fail fast at startup.
     */
    @PostConstruct
    void validateSecret() {
        boolean prod = Arrays.asList(environment.getActiveProfiles()).contains("prod");
        if (prod && (webhookSecret == null || webhookSecret.isBlank()
                || DEFAULT_WEBHOOK_SECRET.equals(webhookSecret))) {
            throw new IllegalStateException(
                "github.webhook-secret must be set to a non-default value in the prod profile. "
                + "Refusing to start with the public default GitHub webhook secret.");
        }
    }

    public boolean verifySignature(String rawPayload, String signatureHeader) {
        if (signatureHeader == null || !signatureHeader.startsWith("sha256=")) {
            return false;
        }

        String expectedSignature = signatureHeader.substring(7);
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            SecretKeySpec secretKey = new SecretKeySpec(webhookSecret.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
            mac.init(secretKey);

            byte[] hmacBytes = mac.doFinal(rawPayload.getBytes(StandardCharsets.UTF_8));
            StringBuilder hexString = new StringBuilder();
            for (byte b : hmacBytes) {
                hexString.append(String.format("%02x", b));
            }

            return MessageDigest.isEqual(
                hexString.toString().getBytes(StandardCharsets.UTF_8),
                expectedSignature.getBytes(StandardCharsets.UTF_8)
            );
        } catch (Exception e) {
            return false;
        }
    }

    @Transactional
    public boolean processWebhook(String deliveryId, String eventType, String rawPayload) {
        // Idempotency check
        if (deliveryId != null && webhookRepository.existsByDeliveryId(deliveryId)) {
            return true; // Already processed, return success
        }

        if (!"pull_request".equalsIgnoreCase(eventType)) {
            recordWebhookProcessed(deliveryId, eventType);
            return true;
        }

        try {
            JsonNode root = objectMapper.readTree(rawPayload);
            String action = root.path("action").asText();
            JsonNode prNode = root.path("pull_request");

            if (!prNode.isMissingNode()) {
                int prNumber = prNode.path("number").asInt();
                long githubPrId = prNode.path("id").asLong();
                boolean merged = prNode.path("merged").asBoolean(false);
                String repoFullName = root.path("repository").path("full_name").asText();

                // Identify the PR by GitHub's GLOBALLY-UNIQUE pull_request.id — never by PR number,
                // which is only unique within a repository (repo A PR #42 must not mutate repo B PR #42).
                Optional<GitHubPullRequestEntity> prOpt = pullRequestRepository.findByGithubPrId(githubPrId);

                if (prOpt.isPresent()) {
                    GitHubPullRequestEntity prEntity = prOpt.get();
                    WorkRepositoryLink link = linkRepository.findById(prEntity.getWorkRepositoryLinkId()).orElse(null);

                    // Defence in depth: the webhook's repository.full_name must match the repository
                    // the tracked PR is actually linked to.
                    if (link != null && !repositoryFullNameMatches(link, repoFullName)) {
                        recordWebhookProcessed(deliveryId, eventType);
                        return true;
                    }

                    if (link != null) {
                        EngineerAssignment assignment = assignmentRepository.findById(link.getAssignmentId()).orElse(null);
                        UUID userId = assignment != null ? assignment.getUserId() : null;

                        switch (action) {
                            case "opened" -> {
                                link.setWorkState(WorkState.UNDER_REVIEW);
                                prEntity.setStatus("OPEN");
                                if (userId != null) {
                                    timelineService.recordEvent(userId, "OPENED_GITHUB_PULL_REQUEST", prEntity.getId());
                                }
                            }
                            case "synchronize" -> {
                                link.setWorkState(WorkState.UPDATED);
                                prEntity.setStatus("OPEN");
                                if (userId != null) {
                                    timelineService.recordEvent(userId, "UPDATED_GITHUB_PULL_REQUEST", prEntity.getId());
                                }
                            }
                            case "closed" -> {
                                if (merged) {
                                    link.setWorkState(WorkState.COMPLETED);
                                    prEntity.setStatus("MERGED");
                                    if (userId != null) {
                                        timelineService.recordEvent(userId, "GITHUB_PR_APPROVED", prEntity.getId());
                                        timelineService.recordEvent(userId, "COMPLETED_GITHUB_WORK", prEntity.getId());
                                    }
                                } else {
                                    prEntity.setStatus("CLOSED");
                                }
                            }
                        }

                        pullRequestRepository.save(prEntity);
                        linkRepository.save(link);
                    }
                }
            }

            recordWebhookProcessed(deliveryId, eventType);
            return true;
        } catch (Exception e) {
            throw new RuntimeException("Failed to process GitHub webhook: " + e.getMessage(), e);
        }
    }

    private void recordWebhookProcessed(String deliveryId, String eventType) {
        if (deliveryId != null && !deliveryId.isEmpty()) {
            webhookRepository.save(new ProcessedWebhook(UUID.randomUUID(), deliveryId, eventType));
        }
    }
}

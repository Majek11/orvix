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
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Optional;
import java.util.UUID;

@Service
public class GitHubWebhookService {

    private final ProcessedWebhookRepository webhookRepository;
    private final GitHubPullRequestRepository pullRequestRepository;
    private final WorkRepositoryLinkRepository linkRepository;
    private final EngineerAssignmentRepository assignmentRepository;
    private final TimelineService timelineService;
    private final ObjectMapper objectMapper;

    private final String webhookSecret;

    public GitHubWebhookService(ProcessedWebhookRepository webhookRepository,
                                 GitHubPullRequestRepository pullRequestRepository,
                                 WorkRepositoryLinkRepository linkRepository,
                                 EngineerAssignmentRepository assignmentRepository,
                                 TimelineService timelineService,
                                 ObjectMapper objectMapper,
                                 @Value("${github.webhook-secret:orvix-dev-webhook-secret}") String webhookSecret) {
        this.webhookRepository = webhookRepository;
        this.pullRequestRepository = pullRequestRepository;
        this.linkRepository = linkRepository;
        this.assignmentRepository = assignmentRepository;
        this.timelineService = timelineService;
        this.objectMapper = objectMapper;
        this.webhookSecret = webhookSecret;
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

                // Locate PR by githubPrId or prNumber
                Optional<GitHubPullRequestEntity> prOpt = pullRequestRepository.findAll().stream()
                    .filter(pr -> pr.getGithubPrId().equals(githubPrId) || pr.getPrNumber() == prNumber)
                    .findFirst();

                if (prOpt.isPresent()) {
                    GitHubPullRequestEntity prEntity = prOpt.get();
                    WorkRepositoryLink link = linkRepository.findById(prEntity.getWorkRepositoryLinkId()).orElse(null);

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

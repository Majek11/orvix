package com.orvix.api.github.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.github.entity.GitHubPullRequestEntity;
import com.orvix.api.github.entity.GitHubRepositoryEntity;
import com.orvix.api.github.entity.WorkRepositoryLink;
import com.orvix.api.github.entity.WorkState;
import com.orvix.api.github.repository.GitHubPullRequestRepository;
import com.orvix.api.github.repository.GitHubRepositoryRepository;
import com.orvix.api.github.repository.ProcessedWebhookRepository;
import com.orvix.api.github.repository.WorkRepositoryLinkRepository;
import com.orvix.api.simulation.assignment.repository.EngineerAssignmentRepository;
import com.orvix.api.timeline.service.TimelineService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.OffsetDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/** F6: a webhook must be matched by the globally-unique PR id AND verified against the linked repo. */
class GitHubWebhookIdentityTest {

    // Concrete services can't be Mockito-mocked on Java 25; use a no-op stub subclass.
    static class StubTimeline extends TimelineService {
        StubTimeline() { super(null, null, null, null, null, null, null); }
        @Override public void recordEvent(UUID u, String e, UUID r) {}
    }

    private GitHubPullRequestRepository prRepo;
    private WorkRepositoryLinkRepository linkRepo;
    private GitHubRepositoryRepository repoRepo;
    private EngineerAssignmentRepository assignmentRepo;
    private ProcessedWebhookRepository webhookRepo;
    private GitHubWebhookService service;

    @BeforeEach
    void setUp() {
        prRepo = mock(GitHubPullRequestRepository.class);
        linkRepo = mock(WorkRepositoryLinkRepository.class);
        repoRepo = mock(GitHubRepositoryRepository.class);
        assignmentRepo = mock(EngineerAssignmentRepository.class);
        webhookRepo = mock(ProcessedWebhookRepository.class);
        service = new GitHubWebhookService(webhookRepo, prRepo, linkRepo, assignmentRepo, repoRepo,
                new StubTimeline(), new ObjectMapper(), mock(org.springframework.core.env.Environment.class), "a-secret");
        when(webhookRepo.existsByDeliveryId(any())).thenReturn(false);
    }

    private String payload(long id, int number, String repoFullName, String action, boolean merged) {
        return "{\"action\":\"" + action + "\",\"pull_request\":{\"id\":" + id + ",\"number\":" + number
                + ",\"merged\":" + merged + "},\"repository\":{\"full_name\":\"" + repoFullName + "\"}}";
    }

    private GitHubPullRequestEntity pr(UUID linkId, long githubPrId, int number) {
        return new GitHubPullRequestEntity(UUID.randomUUID(), linkId, githubPrId, number, "t", "b",
                "https://github.com/x/pull/" + number, "feature", "main", "dev", "OPEN",
                OffsetDateTime.now(), OffsetDateTime.now());
    }

    private WorkRepositoryLink link(UUID linkId, UUID repoId) {
        return new WorkRepositoryLink(linkId, UUID.randomUUID(), repoId, WorkState.PR_SUBMITTED, "feature");
    }

    private GitHubRepositoryEntity repo(UUID repoId, String fullName) {
        return new GitHubRepositoryEntity(repoId, UUID.randomUUID(), 1L, "repo", fullName, "org",
                "main", false, "https://github.com/" + fullName, OffsetDateTime.now());
    }

    @Test
    void webhookForOneRepoDoesNotMutateAnotherReposPrWithSameNumber() {
        // Incoming webhook is for repo-B PR #42 (global id 999) — no tracked PR has that global id.
        when(prRepo.findByGithubPrId(999L)).thenReturn(Optional.empty());

        boolean ok = service.processWebhook("d1", "pull_request", payload(999L, 42, "org/repo-b", "closed", true));

        assertThat(ok).isTrue();
        verify(prRepo, never()).save(any());
        verify(linkRepo, never()).save(any());
    }

    @Test
    void webhookWithMismatchedRepositoryIsIgnored() {
        UUID linkId = UUID.randomUUID();
        UUID repoId = UUID.randomUUID();
        when(prRepo.findByGithubPrId(555L)).thenReturn(Optional.of(pr(linkId, 555L, 42)));
        when(linkRepo.findById(linkId)).thenReturn(Optional.of(link(linkId, repoId)));
        when(repoRepo.findById(repoId)).thenReturn(Optional.of(repo(repoId, "org/repo-a")));

        // Same global id but the payload claims a different repository -> must be ignored.
        boolean ok = service.processWebhook("d2", "pull_request", payload(555L, 42, "attacker/evil", "closed", true));

        assertThat(ok).isTrue();
        verify(linkRepo, never()).save(any());
        verify(prRepo, never()).save(any());
    }

    @Test
    void webhookWithMatchingRepositoryIsProcessed() {
        UUID linkId = UUID.randomUUID();
        UUID repoId = UUID.randomUUID();
        when(prRepo.findByGithubPrId(777L)).thenReturn(Optional.of(pr(linkId, 777L, 42)));
        when(linkRepo.findById(linkId)).thenReturn(Optional.of(link(linkId, repoId)));
        when(repoRepo.findById(repoId)).thenReturn(Optional.of(repo(repoId, "org/repo-a")));
        when(assignmentRepo.findById(any())).thenReturn(Optional.empty());

        boolean ok = service.processWebhook("d3", "pull_request", payload(777L, 42, "org/repo-a", "closed", true));

        assertThat(ok).isTrue();
        verify(linkRepo).save(any());
        verify(prRepo).save(any());
    }
}

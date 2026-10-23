package com.orvix.api.timeline.service;

import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.experience.repository.SubmissionRepository;
import com.orvix.api.review.entity.Review;
import com.orvix.api.review.repository.ReviewRepository;
import com.orvix.api.timeline.dto.TimelineResponse;
import com.orvix.api.timeline.entity.TimelineEvent;
import com.orvix.api.timeline.repository.TimelineEventRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.annotation.Propagation;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class TimelineService {

    private final TimelineEventRepository timelineEventRepository;
    private final ExperienceRepository experienceRepository;
    private final ReviewRepository reviewRepository;
    private final SubmissionRepository submissionRepository;
    private final com.orvix.api.simulation.company.repository.CompanyRepository companyRepository;
    private final com.orvix.api.simulation.contribution.repository.PullRequestRepository pullRequestRepository;
    private final com.orvix.api.simulation.review.repository.PullRequestReviewRepository prReviewRepository;

    public TimelineService(TimelineEventRepository timelineEventRepository,
                           ExperienceRepository experienceRepository,
                           ReviewRepository reviewRepository,
                           SubmissionRepository submissionRepository,
                           com.orvix.api.simulation.company.repository.CompanyRepository companyRepository,
                           com.orvix.api.simulation.contribution.repository.PullRequestRepository pullRequestRepository,
                           com.orvix.api.simulation.review.repository.PullRequestReviewRepository prReviewRepository) {
        this.timelineEventRepository = timelineEventRepository;
        this.experienceRepository = experienceRepository;
        this.reviewRepository = reviewRepository;
        this.submissionRepository = submissionRepository;
        this.companyRepository = companyRepository;
        this.pullRequestRepository = pullRequestRepository;
        this.prReviewRepository = prReviewRepository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void recordEvent(UUID userId, String eventType, UUID referenceId) {
        TimelineEvent event = new TimelineEvent(
                UUID.randomUUID(),
                userId,
                eventType,
                referenceId,
                LocalDateTime.now()
        );
        timelineEventRepository.save(event);
    }

    @Transactional(readOnly = true)
    public List<TimelineResponse> getUserTimeline(UUID userId) {
        List<TimelineEvent> events = timelineEventRepository.findByUserIdOrderByCreatedAtDesc(userId);
        List<TimelineResponse> responses = new ArrayList<>();

        for (TimelineEvent event : events) {
            String title = "Unknown Activity";
            String description = "";

            if ("SUBMITTED_REFLECTION".equals(event.getEventType())) {
                Experience exp = experienceRepository.findById(event.getReferenceId()).orElse(null);
                if (exp != null) {
                    title = "Scenario Completed: " + exp.getTitle();
                    description = "You submitted your architectural reflection.";
                }
            } else if ("RECEIVED_REVIEW".equals(event.getEventType())) {
                Review rev = reviewRepository.findById(event.getReferenceId()).orElse(null);
                if (rev != null) {
                    Submission sub = submissionRepository.findById(rev.getSubmissionId()).orElse(null);
                    if (sub != null) {
                        Experience exp = experienceRepository.findById(sub.getExperienceId()).orElse(null);
                        if (exp != null) {
                            title = "Peer Review Received";
                            description = "Another engineer provided feedback on your architecture for '" + exp.getTitle() + "'.";
                        }
                    }
                }
            } else if ("COMPLETED_ONBOARDING".equals(event.getEventType())) {
                title = "Engineering Profile Created";
                description = "You defined your technical interests and experience level.";
            } else if ("JOINED_COMPANY".equals(event.getEventType())) {
                com.orvix.api.simulation.company.entity.Company company = companyRepository.findById(event.getReferenceId()).orElse(null);
                if (company != null) {
                    title = "Joined " + company.getName();
                    description = "You were matched with the engineering organization at " + company.getName() + " based on your profile.";
                }
            } else if ("SUBMITTED_PULL_REQUEST".equals(event.getEventType())) {
                com.orvix.api.simulation.contribution.entity.PullRequest pr = pullRequestRepository.findById(event.getReferenceId()).orElse(null);
                if (pr != null) {
                    title = "Pull Request Submitted";
                    description = "You opened PR: " + pr.getTitle();
                }
            } else if ("RECEIVED_PR_REVIEW".equals(event.getEventType())) {
                com.orvix.api.simulation.review.entity.PullRequestReview rev = prReviewRepository.findById(event.getReferenceId()).orElse(null);
                if (rev != null) {
                    title = "Senior Engineer Review";
                    description = "Your Pull Request received a formal code review with status: " + rev.getDecision();
                }
            } else if ("SUBMITTED_REVISION".equals(event.getEventType())) {
                com.orvix.api.simulation.contribution.entity.PullRequest pr = pullRequestRepository.findById(event.getReferenceId()).orElse(null);
                if (pr != null) {
                    title = "Code Revision Submitted";
                    description = "You updated PR: " + pr.getTitle() + " based on review feedback.";
                }
            } else if ("CONNECTED_REPOSITORY".equals(event.getEventType())) {
                title = "Connected Software Repository";
                description = "You linked a real GitHub repository to your Orvix engineering assignment.";
            } else if ("OPENED_GITHUB_PULL_REQUEST".equals(event.getEventType())) {
                title = "GitHub Pull Request Opened";
                description = "You submitted a real GitHub Pull Request for engineering review.";
            } else if ("UPDATED_GITHUB_PULL_REQUEST".equals(event.getEventType())) {
                title = "GitHub Pull Request Updated";
                description = "Pushed new commits to your connected GitHub Pull Request.";
            } else if ("GITHUB_PR_APPROVED".equals(event.getEventType())) {
                title = "GitHub Pull Request Approved";
                description = "Your GitHub Pull Request was approved and merged.";
            } else if ("COMPLETED_GITHUB_WORK".equals(event.getEventType())) {
                title = "Engineering Assignment Completed";
                description = "Successfully finished real-world engineering work via GitHub workflow.";
            } else if ("WORK_APPROVED".equals(event.getEventType())) {
                title = "Engineering Review Approved";
                description = "Your implementation received an approval from an engineering reviewer.";
            } else if ("CHANGES_REQUESTED".equals(event.getEventType())) {
                title = "Changes Requested on PR";
                description = "An engineering reviewer requested specific changes and trade-off adjustments on your work.";
            } else if ("ENGINEERING_REVIEW_RECEIVED".equals(event.getEventType())) {
                title = "Engineering Review Feedback";
                description = "You received detailed engineering review comments and observations.";
            } else if ("UPDATED_PULL_REQUEST".equals(event.getEventType())) {
                title = "Resubmitted PR After Review";
                description = "You updated your implementation and resubmitted your PR for re-review.";
            } else if ("CREATED_STARTER_REPOSITORY".equals(event.getEventType())) {
                title = "Created a Starter Repository";
                description = "Orvix set up your repository with a failing test for each acceptance criterion.";
            } else if ("STARTED_NEXT_TICKET".equals(event.getEventType())) {
                title = "Started a New Ticket";
                description = "You finished your previous ticket and picked up the next one in your sprint.";
            } else if ("OUTCOME_GENERATED".equals(event.getEventType())) {
                title = "System Outcome Observed";
                description = "Simulated system performance and reliability metrics materialized following decision implementation.";
            } else if ("OUTCOME_REFLECTION_SUBMITTED".equals(event.getEventType())) {
                title = "Outcome Reflection Completed";
                description = "You completed structured reflection on system consequences, trade-offs, and unexpected outcomes.";
            } else if ("OUTCOME_FOLLOWUP_PROPOSED".equals(event.getEventType())) {
                title = "Decision Follow-Up Proposed";
                description = "You proposed an architectural revision or follow-up decision based on observed system outcomes.";
            }

            responses.add(new TimelineResponse(
                    event.getId(),
                    event.getEventType(),
                    title,
                    description,
                    event.getCreatedAt()
            ));
        }
        return responses;
    }
}

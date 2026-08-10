package com.orvix.api.experience.service;

import com.orvix.api.experience.entity.ExperienceFeedback;
import com.orvix.api.experience.repository.ExperienceFeedbackRepository;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.simulation.work.entity.WorkAssignment;
import com.orvix.api.simulation.work.repository.WorkAssignmentRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.UUID;

@Service
public class ExperienceFeedbackService {
    private final ExperienceFeedbackRepository feedbackRepository;
    private final UserRepository userRepository;
    private final WorkAssignmentRepository workAssignmentRepository;

    public ExperienceFeedbackService(ExperienceFeedbackRepository feedbackRepository, 
                                     UserRepository userRepository, 
                                     WorkAssignmentRepository workAssignmentRepository) {
        this.feedbackRepository = feedbackRepository;
        this.userRepository = userRepository;
        this.workAssignmentRepository = workAssignmentRepository;
    }

    @Transactional
    public void submitFeedback(UUID userId, UUID workId, short difficulty, short realism, short clarity, String notes) {
        if (feedbackRepository.findByUserIdAndWorkId(userId, workId).isPresent()) {
            throw new IllegalStateException("Feedback already submitted for this work item.");
        }

        User user = userRepository.findById(userId).orElseThrow();
        WorkAssignment work = workAssignmentRepository.findById(workId).orElseThrow();

        ExperienceFeedback feedback = new ExperienceFeedback();
        feedback.setUser(user);
        feedback.setWork(work);
        feedback.setDifficulty(difficulty);
        feedback.setRealism(realism);
        feedback.setClarity(clarity);
        feedback.setNotes(notes);

        feedbackRepository.save(feedback);
    }
}

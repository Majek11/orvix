package com.orvix.api.notification;

import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.identity.service.AuthEmailSender;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Emails an engineer when their work is reviewed.
 *
 * <p>Runs only after the review has committed (no email for a review that rolled back) and on a
 * background thread, so a slow or failing mail server never delays or fails the reviewer's request.
 */
@Component
public class ReviewNotificationListener {

    private static final Logger log = LoggerFactory.getLogger(ReviewNotificationListener.class);

    private final UserRepository userRepository;
    private final AuthEmailSender emailSender;
    private final String frontendUrl;

    public ReviewNotificationListener(UserRepository userRepository,
                                      AuthEmailSender emailSender,
                                      @Value("${app.frontend-url:http://localhost:3000}") String frontendUrl) {
        this.userRepository = userRepository;
        this.emailSender = emailSender;
        this.frontendUrl = frontendUrl;
    }

    @Async
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onReview(ReviewNotificationEvent event) {
        try {
            User user = userRepository.findById(event.recipientUserId()).orElse(null);
            if (user == null || user.getEmail() == null) {
                return;
            }
            String link = frontendUrl + event.path();
            emailSender.send(user.getId(), user.getEmail(), event.subject(), body(user, event, link), link);
        } catch (Exception e) {
            // Notifications are best effort; never let them surface as errors.
            log.warn("Review notification for user [{}] failed: {}", event.recipientUserId(), e.getClass().getSimpleName());
        }
    }

    static String body(User user, ReviewNotificationEvent event, String link) {
        String greeting = user.getFirstName() != null && !user.getFirstName().isBlank()
                ? "Hi " + user.getFirstName().trim() + ","
                : "Hi,";
        StringBuilder body = new StringBuilder()
                .append(greeting).append("\n\n")
                .append(event.headline()).append("\n\n");
        if (event.snippet() != null && !event.snippet().isBlank()) {
            body.append("From the review:\n\"").append(event.snippet().trim()).append("\"\n\n");
        }
        return body.append("Open it in Orvix:\n").append(link).append("\n\n")
                .append("You're receiving this because someone reviewed your work on Orvix.\n")
                .toString();
    }
}

package com.orvix.api.notification;

import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.identity.service.AuthEmailSender;
import com.orvix.api.identity.service.OrvixEmail;
import org.junit.jupiter.api.Test;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class ReviewNotificationListenerTest {

    /** Hand-written stub: Mockito cannot instrument concrete classes on every supported JDK. */
    static class RecordingSender extends AuthEmailSender {
        String to;
        String subject;
        String body;
        String html;
        String link;

        RecordingSender() { super(null, "no-reply@example.com", false); }

        @Override
        public void send(UUID userId, String to, OrvixEmail email) {
            this.to = to;
            this.subject = email.subject();
            this.body = email.text();
            this.html = email.html();
            this.link = email.actionUrl();
        }
    }

    private final User ada = new User(UUID.randomUUID(), "ada@example.com", "hash", "Ada", "Obi", true, Role.ENGINEER, LocalDateTime.now());

    @Test
    void emailsTheReviewedEngineerWithTheSnippetAndLink() {
        UserRepository users = mock(UserRepository.class);
        when(users.findById(ada.getId())).thenReturn(Optional.of(ada));
        RecordingSender sender = new RecordingSender();
        ReviewNotificationListener listener = new ReviewNotificationListener(users, sender, "https://useorvix.site");

        listener.onReview(new ReviewNotificationEvent(ada.getId(), "Changes requested on your pull request",
                "Sam reviewed your pull request and asked for changes.", "Add an idempotency key.", "/journey/workspace/pull-request"));

        assertThat(sender.to).isEqualTo("ada@example.com");
        assertThat(sender.subject).isEqualTo("Changes requested on your pull request");
        assertThat(sender.link).isEqualTo("https://useorvix.site/journey/workspace/pull-request");
        assertThat(sender.body).contains("Hi Ada,").contains("\"Add an idempotency key.\"").contains(sender.link);
        assertThat(sender.html).contains("Add an idempotency key.").contains("href=\"" + sender.link + "\"");
    }

    @Test
    void unknownRecipientSendsNothing() {
        UserRepository users = mock(UserRepository.class);
        when(users.findById(ada.getId())).thenReturn(Optional.empty());
        RecordingSender sender = new RecordingSender();

        new ReviewNotificationListener(users, sender, "https://useorvix.site")
                .onReview(new ReviewNotificationEvent(ada.getId(), "s", "h", null, "/reviews"));

        assertThat(sender.to).isNull();
    }

    @Test
    void bodyOmitsTheQuoteWhenThereIsNoSnippet() {
        OrvixEmail email = ReviewNotificationListener.email(ada,
                new ReviewNotificationEvent(ada.getId(), "Your decision record was accepted", "It was accepted.", null, "/decisions/x"),
                "https://useorvix.site/decisions/x");
        assertThat(email.text()).doesNotContain("From the review");
        assertThat(email.html()).doesNotContain("From the review");
    }
}

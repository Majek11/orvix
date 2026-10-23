package com.orvix.api.today;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.experience.repository.ExperienceRepository;
import com.orvix.api.experience.repository.SubmissionRepository;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.notification.ReviewNotificationEvent;
import com.orvix.api.review.dto.SubmitFeedbackRequest;
import com.orvix.api.review.repository.ReviewRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.event.ApplicationEvents;
import org.springframework.test.context.event.RecordApplicationEvents;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** The Today view and the review-notification event, end to end against Postgres. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
@RecordApplicationEvents
class TodayIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private ExperienceRepository experienceRepository;
    @Autowired private SubmissionRepository submissionRepository;
    @Autowired private ReviewRepository reviewRepository;
    @Autowired private JwtService jwtService;
    @Autowired private ApplicationEvents events;

    private User engineerA;
    private String tokenA;
    private String tokenB;
    private Submission submissionA;
    private Experience secondScenario;

    @BeforeEach
    void setUp() {
        reviewRepository.deleteAll();
        submissionRepository.deleteAll();
        experienceRepository.deleteAll();

        engineerA = userRepository.save(new User(UUID.randomUUID(), "today-a-" + UUID.randomUUID() + "@example.com", "hash",
                "Ada", "Obi", true, Role.ENGINEER, LocalDateTime.now()));
        User engineerB = userRepository.save(new User(UUID.randomUUID(), "today-b-" + UUID.randomUUID() + "@example.com", "hash", null, null, true, Role.REVIEWER, LocalDateTime.now()));
        tokenA = "Bearer " + jwtService.generateToken(engineerA);
        tokenB = "Bearer " + jwtService.generateToken(engineerB);

        Experience first = experienceRepository.save(new Experience(UUID.randomUUID(), "Database CPU Maxed Out", "Brief.", LocalDateTime.now().minusDays(1)));
        secondScenario = experienceRepository.save(new Experience(UUID.randomUUID(), "Distributed Transaction Failure", "Brief.", LocalDateTime.now()));
        submissionA = submissionRepository.save(new Submission(UUID.randomUUID(), engineerA.getId(), first.getId(), "Add an index.", LocalDateTime.now()));
    }

    @Test
    void todayShowsNextScenarioAndSubmissionWaitingForReview() throws Exception {
        mockMvc.perform(get("/api/v1/today").header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nextAction.kind").value("SCENARIO"))
                .andExpect(jsonPath("$.nextAction.title").value("Distributed Transaction Failure"))
                .andExpect(jsonPath("$.nextAction.href").value("/experiences/" + secondScenario.getId()))
                .andExpect(jsonPath("$.inReview[0].kind").value("SUBMISSION"))
                .andExpect(jsonPath("$.inReview[0].title").value("Database CPU Maxed Out"))
                .andExpect(jsonPath("$.latestFeedback").doesNotExist());
    }

    @Test
    void afterOnboardingTheFirstActionIsTheMatchedSprintTicket() throws Exception {
        mockMvc.perform(post("/api/v1/journey/onboarding")
                        .header("Authorization", tokenA)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"technologies\":[\"Java\"],\"interests\":[\"Payments\"],\"industries\":[\"FinTech\"],\"experienceLevel\":\"Beginner\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(get("/api/v1/today").header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nextAction.kind").value("ASSIGNMENT"))
                .andExpect(jsonPath("$.nextAction.href").value("/journey/workspace"))
                .andExpect(jsonPath("$.nextAction.cta").value("Start ticket"));
    }

    @Test
    void feedbackNotifiesTheAuthorAndBecomesLatestFeedback() throws Exception {
        mockMvc.perform(post("/api/v1/reviews/submissions/" + submissionA.getId())
                        .header("Authorization", tokenB)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(objectMapper.writeValueAsString(new SubmitFeedbackRequest("Good call on the index. Also cap the JSONB writes."))))
                .andExpect(status().isCreated());

        List<ReviewNotificationEvent> sent = events.stream(ReviewNotificationEvent.class).toList();
        assertThat(sent).hasSize(1);
        assertThat(sent.get(0).recipientUserId()).isEqualTo(engineerA.getId());
        assertThat(sent.get(0).subject()).isEqualTo("You have feedback on Database CPU Maxed Out");
        assertThat(sent.get(0).path()).isEqualTo("/reviews");

        mockMvc.perform(get("/api/v1/today").header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.inReview").isEmpty())
                .andExpect(jsonPath("$.latestFeedback.kind").value("SUBMISSION"))
                .andExpect(jsonPath("$.latestFeedback.improvement").value("Good call on the index. Also cap the JSONB writes."));
    }

    @Test
    void anOpenIncidentTakesPriority() throws Exception {
        mockMvc.perform(post("/api/v1/incidents/start/80000000-0000-0000-0000-000000000001").header("Authorization", tokenA))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/v1/today").header("Authorization", tokenA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.nextAction.kind").value("INCIDENT"))
                .andExpect(jsonPath("$.nextAction.cta").value("Continue investigation"));
    }

    @Test
    void todayRequiresAuthentication() throws Exception {
        mockMvc.perform(get("/api/v1/today")).andExpect(status().isUnauthorized());
    }
}

package com.orvix.api.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.entity.BookedMentorSession;
import com.orvix.api.mentorship.entity.HumanMentorProfile;
import com.orvix.api.mentorship.entity.SessionStatus;
import com.orvix.api.mentorship.repository.BookedMentorSessionRepository;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "orvix.rate-limit.auth-per-minute=1000")
@AutoConfigureMockMvc
@Testcontainers
class AdminConsoleIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    private static final String PASSWORD = "Str0ng!Passw0rd-admin";

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired UserRepository userRepository;
    @Autowired HumanMentorProfileRepository profileRepository;
    @Autowired BookedMentorSessionRepository sessionRepository;
    @Autowired JwtService jwtService;
    @Autowired PasswordEncoder passwordEncoder;

    private User admin;
    private User engineer;
    private final String run = UUID.randomUUID().toString().substring(0, 8);

    @BeforeEach
    void setUp() {
        admin = user("admin", Role.ADMIN, true);
        engineer = user("engineer", Role.ENGINEER, true);
    }

    private User user(String name, Role role, boolean verified) {
        return userRepository.save(new User(UUID.randomUUID(), name + "-" + run + "@orvix.test", passwordEncoder.encode(PASSWORD),
                name.substring(0, 1).toUpperCase() + name.substring(1), "Tester", verified, role, LocalDateTime.now()));
    }

    private ResultActions as(User u, MockHttpServletRequestBuilder request) throws Exception {
        return mockMvc.perform(request.header("Authorization", "Bearer " + jwtService.generateToken(u))
                .contentType(MediaType.APPLICATION_JSON));
    }

    private String token(User u) {
        return "Bearer " + jwtService.generateToken(userRepository.findById(u.getId()).orElseThrow());
    }

    @Test
    void onlyAdministratorsCanUseTheConsole() throws Exception {
        for (String path : new String[]{"/api/v1/admin/overview", "/api/v1/admin/users", "/api/v1/admin/sessions", "/api/v1/admin/audit"}) {
            as(engineer, get(path)).andExpect(status().isForbidden());
            as(admin, get(path)).andExpect(status().isOk());
        }
        mockMvc.perform(get("/api/v1/admin/overview")).andExpect(status().isUnauthorized());
    }

    @Test
    void meDescribesTheSignedInUser() throws Exception {
        as(admin, get("/api/v1/auth/me"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"))
                .andExpect(jsonPath("$.email").value(admin.getEmail()));
        mockMvc.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void searchesUsersWithPagingAndFilters() throws Exception {
        user("reviewer", Role.REVIEWER, true);
        user("unverified", Role.ENGINEER, false);

        as(admin, get("/api/v1/admin/users").param("q", run).param("size", "2"))
                .andExpect(jsonPath("$.items.length()").value(2))
                .andExpect(jsonPath("$.totalItems").value(4))
                .andExpect(jsonPath("$.totalPages").value(2));
        as(admin, get("/api/v1/admin/users").param("q", "REVIEWER-" + run))
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].role").value("REVIEWER"));
        as(admin, get("/api/v1/admin/users").param("q", run).param("role", "ENGINEER"))
                .andExpect(jsonPath("$.totalItems").value(2));
        as(admin, get("/api/v1/admin/users").param("q", run).param("status", "unverified"))
                .andExpect(jsonPath("$.totalItems").value(1))
                .andExpect(jsonPath("$.items[0].emailVerified").value(false));
        // LIKE wildcards in the query are literal.
        as(admin, get("/api/v1/admin/users").param("q", "%")).andExpect(jsonPath("$.totalItems").value(0));
        as(admin, get("/api/v1/admin/users").param("status", "bogus")).andExpect(status().isBadRequest());
    }

    @Test
    void suspensionEndsSessionsAndBlocksSignInUntilReinstated() throws Exception {
        String engineerToken = token(engineer);
        String login = objectMapper.writeValueAsString(java.util.Map.of("email", engineer.getEmail(), "password", PASSWORD));
        JsonNode session = objectMapper.readTree(mockMvc.perform(post("/api/v1/auth/login")
                .contentType(MediaType.APPLICATION_JSON).content(login)).andReturn().getResponse().getContentAsString());
        String refresh = objectMapper.writeValueAsString(java.util.Map.of("refreshToken", session.get("refreshToken").asText()));

        as(admin, post("/api/v1/admin/users/" + engineer.getId() + "/suspend").content("{\"reason\":\" \"}"))
                .andExpect(status().isBadRequest());
        as(admin, post("/api/v1/admin/users/" + admin.getId() + "/suspend").content("{\"reason\":\"oops\"}"))
                .andExpect(status().isConflict());
        as(admin, post("/api/v1/admin/users/" + engineer.getId() + "/suspend").content("{\"reason\":\"Spam reports\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.suspended").value(true));

        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", engineerToken)).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/v1/engineer/journey").header("Authorization", token(engineer))).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(login))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.code").value("ACCOUNT_SUSPENDED"));
        mockMvc.perform(post("/api/v1/auth/refresh").contentType(MediaType.APPLICATION_JSON).content(refresh))
                .andExpect(status().is4xxClientError());

        as(admin, get("/api/v1/admin/users/" + engineer.getId()))
                .andExpect(jsonPath("$.suspendedReason").value("Spam reports"))
                .andExpect(jsonPath("$.adminActions[0].event").value("User Suspended"))
                .andExpect(jsonPath("$.adminActions[0].actorEmail").value(admin.getEmail()));

        as(admin, post("/api/v1/admin/users/" + engineer.getId() + "/reinstate")).andExpect(status().isOk());
        mockMvc.perform(post("/api/v1/auth/login").contentType(MediaType.APPLICATION_JSON).content(login))
                .andExpect(status().isOk());
    }

    @Test
    void signOutEverywhereInvalidatesExistingTokens() throws Exception {
        String engineerToken = token(engineer);
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", engineerToken)).andExpect(status().isOk());
        as(admin, post("/api/v1/admin/users/" + engineer.getId() + "/sign-out")).andExpect(status().isNoContent());
        mockMvc.perform(get("/api/v1/auth/me").header("Authorization", engineerToken)).andExpect(status().isUnauthorized());
    }

    @Test
    void roleChangesAreAuditedWithTheirTarget() throws Exception {
        as(admin, put("/api/v1/admin/users/" + engineer.getId() + "/role").content("{\"role\":\"REVIEWER\"}"))
                .andExpect(status().isNoContent());
        as(admin, put("/api/v1/admin/users/" + engineer.getId() + "/role").content("{\"role\":\"WIZARD\"}"))
                .andExpect(status().isBadRequest());
        as(admin, get("/api/v1/admin/audit").param("targetId", engineer.getId().toString()).param("adminOnly", "true"))
                .andExpect(jsonPath("$.items.length()").value(1))
                .andExpect(jsonPath("$.items[0].details").value(engineer.getEmail() + ": ENGINEER -> REVIEWER"))
                .andExpect(jsonPath("$.items[0].targetType").value("USER"));
        as(admin, post("/api/v1/admin/users/" + engineer.getId() + "/resend-verification")).andExpect(status().isConflict());
    }

    @Test
    void cancelsAScheduledSessionButNotACompletedOne() throws Exception {
        User mentorUser = user("mentor", Role.ENGINEER, true);
        HumanMentorProfile profile = profileRepository.save(new HumanMentorProfile(mentorUser.getId(), "Staff engineer",
                "Bio", "Acme", "Staff Engineer", 10));
        OffsetDateTime start = OffsetDateTime.now().plusDays(2);
        BookedMentorSession upcoming = sessionRepository.save(new BookedMentorSession(engineer.getId(), profile.getId(), "ORVIX",
                null, "Idempotency " + run, null, null, start, start.plusHours(1), "UTC", null, SessionStatus.SCHEDULED));
        BookedMentorSession done = sessionRepository.save(new BookedMentorSession(engineer.getId(), profile.getId(), "ORVIX",
                null, "Done " + run, null, null, start.minusDays(10), start.minusDays(10).plusHours(1), "UTC", null, SessionStatus.COMPLETED));

        String list = as(admin, get("/api/v1/admin/sessions").param("status", "upcoming").param("size", "100"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        assertTrue(list.contains("Idempotency " + run) && list.contains("Mentor Tester") && !list.contains("Done " + run));

        as(admin, post("/api/v1/admin/sessions/" + done.getId() + "/cancel").content("{\"reason\":\"test\"}"))
                .andExpect(status().isConflict());
        as(admin, post("/api/v1/admin/sessions/" + upcoming.getId() + "/cancel").content("{\"reason\":\"Mentor unavailable\"}"))
                .andExpect(status().isNoContent());
        assertEquals(SessionStatus.CANCELLED, sessionRepository.findById(upcoming.getId()).orElseThrow().getStatus());
        as(admin, get("/api/v1/admin/audit").param("targetId", upcoming.getId().toString()))
                .andExpect(jsonPath("$.items[0].event").value("Session Cancelled"));
    }

    @Test
    void overviewCountsUsersAndPendingMentors() throws Exception {
        as(admin, get("/api/v1/admin/overview"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.usersTotal").value(org.hamcrest.Matchers.greaterThanOrEqualTo(2)))
                .andExpect(jsonPath("$.usersByRole.ADMIN").value(org.hamcrest.Matchers.greaterThanOrEqualTo(1)))
                .andExpect(jsonPath("$.mentorCostMicrosThisMonth").isNumber())
                .andExpect(jsonPath("$.topMentorUsersThisMonth").isArray());
    }
}

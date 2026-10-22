package com.orvix.api.mentorship.controller;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import com.orvix.api.mentorship.entity.MentorApprovalStatus;
import com.orvix.api.mentorship.repository.HumanMentorProfileRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Curated mentors (decision 2026-10-18) through the HTTP stack and PostgreSQL. */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class MentorApprovalIntegrationTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired JwtService jwtService;
    @Autowired UserRepository userRepository;
    @Autowired HumanMentorProfileRepository profileRepository;

    User admin;
    User mentor;
    User engineer;
    UUID profileId;

    private User user(Role role) {
        return userRepository.save(new User(UUID.randomUUID(), role + "-" + UUID.randomUUID() + "@t.dev", "h",
                "First", "Last", true, role, LocalDateTime.now()));
    }

    private String bearer(User u) {
        return "Bearer " + jwtService.generateToken(userRepository.findById(u.getId()).orElseThrow());
    }

    private ResultActions as(User u, org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder req) throws Exception {
        return mockMvc.perform(req.header("Authorization", bearer(u)).contentType(MediaType.APPLICATION_JSON));
    }

    private ResultActions book() throws Exception {
        OffsetDateTime start = OffsetDateTime.now().plusDays(2 + (long) (Math.random() * 300));
        return as(engineer, post("/api/v1/mentors/" + profileId + "/book").content("""
                {"topic":"SYSTEM_DESIGN","context":"help","scheduledStart":"%s","scheduledEnd":"%s","timezone":"UTC"}
                """.formatted(start, start.plusMinutes(30))));
    }

    @BeforeEach
    void setUp() throws Exception {
        admin = user(Role.ADMIN);
        mentor = user(Role.ENGINEER);
        engineer = user(Role.ENGINEER);
        // The mentor creates and publishes a complete profile.
        JsonNode me = objectMapper.readTree(as(mentor, get("/api/v1/mentors/me")).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString());
        profileId = UUID.fromString(me.get("id").asText());
        as(mentor, put("/api/v1/mentors/me").content("""
                {"headline":"Staff Engineer","bio":"Payments","company":"Acme","role":"Staff","yearsExperience":9,
                 "isPublished":true,"topics":["SYSTEM_DESIGN"]}""")).andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("PENDING"));
        as(mentor, post("/api/v1/mentors/me/scheduling/connect").content("{\"calendlyUrl\":\"https://calendly.com/acme/30\"}"))
                .andExpect(status().isOk());
    }

    @Test
    void pendingProfileIsNeitherDiscoverableNorBookable() throws Exception {
        as(engineer, get("/api/v1/mentors")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + profileId + "')]").isEmpty());
        as(engineer, get("/api/v1/mentors/" + profileId)).andExpect(status().isBadRequest());
        as(engineer, get("/api/v1/mentors/" + profileId + "/booking")).andExpect(status().isBadRequest());
        book().andExpect(status().isBadRequest());
        // The owner still sees their own profile and its status.
        as(mentor, get("/api/v1/mentors/" + profileId)).andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("PENDING"));
    }

    @Test
    void mentorsCannotApproveThemselvesOrSmuggleTheStatusIn() throws Exception {
        as(mentor, post("/api/v1/admin/mentors/" + profileId + "/approve")).andExpect(status().isForbidden());
        as(engineer, post("/api/v1/admin/mentors/" + profileId + "/approve")).andExpect(status().isForbidden());
        as(mentor, get("/api/v1/admin/mentors")).andExpect(status().isForbidden());
        // Extra fields in the profile update are ignored.
        as(mentor, put("/api/v1/mentors/me").content("{\"bio\":\"x\",\"approvalStatus\":\"APPROVED\",\"reviewedBy\":\"" + mentor.getId() + "\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.approvalStatus").value("PENDING"));
        // And a mentor cannot make themselves an admin.
        as(mentor, put("/api/v1/admin/users/" + mentor.getId() + "/role").content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());
        assertThat(profileRepository.findById(profileId).orElseThrow().getApprovalStatus()).isEqualTo(MentorApprovalStatus.PENDING);
    }

    @Test
    void adminApprovalMakesTheProfileDiscoverableAndBookable() throws Exception {
        as(admin, get("/api/v1/admin/mentors?status=PENDING")).andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == '" + profileId + "')]").isNotEmpty());
        as(admin, post("/api/v1/admin/mentors/" + profileId + "/approve").content("{\"note\":\"Checked LinkedIn\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.approvalStatus").value("APPROVED"));

        as(engineer, get("/api/v1/mentors")).andExpect(jsonPath("$[?(@.id == '" + profileId + "')]").isNotEmpty());
        as(engineer, get("/api/v1/mentors/" + profileId)).andExpect(status().isOk())
                .andExpect(jsonPath("$.reviewNote").doesNotExist());  // admin note is for the owner only
        book().andExpect(status().isOk());
    }

    @Test
    void changingAVettedClaimOrTheSchedulingLinkSendsTheProfileBackToReview() throws Exception {
        as(admin, post("/api/v1/admin/mentors/" + profileId + "/approve")).andExpect(status().isOk());
        as(mentor, put("/api/v1/mentors/me").content("{\"company\":\"Different Corp\"}"))
                .andExpect(jsonPath("$.approvalStatus").value("PENDING"));
        book().andExpect(status().isBadRequest());

        as(admin, post("/api/v1/admin/mentors/" + profileId + "/approve")).andExpect(status().isOk());
        as(mentor, post("/api/v1/mentors/me/scheduling/connect").content("{\"calendlyUrl\":\"https://calendly.com/other/30\"}"))
                .andExpect(jsonPath("$.approvalStatus").value("PENDING"));
    }

    @Test
    void rejectedAndSuspendedProfilesCannotBeBookedAndNeedAReason() throws Exception {
        as(admin, post("/api/v1/admin/mentors/" + profileId + "/reject")).andExpect(status().isBadRequest());
        as(admin, post("/api/v1/admin/mentors/" + profileId + "/reject").content("{\"note\":\"Profile incomplete\"}"))
                .andExpect(jsonPath("$.approvalStatus").value("REJECTED"));
        book().andExpect(status().isBadRequest());
        as(mentor, get("/api/v1/mentors/me")).andExpect(jsonPath("$.reviewNote").value("Profile incomplete"));

        as(admin, post("/api/v1/admin/mentors/" + profileId + "/approve")).andExpect(status().isOk());
        as(admin, post("/api/v1/admin/mentors/" + profileId + "/suspend").content("{\"note\":\"Reports of no-shows\"}"))
                .andExpect(jsonPath("$.approvalStatus").value("SUSPENDED"));
        book().andExpect(status().isBadRequest());
        as(engineer, get("/api/v1/mentors")).andExpect(jsonPath("$[?(@.id == '" + profileId + "')]").isEmpty());
    }
}

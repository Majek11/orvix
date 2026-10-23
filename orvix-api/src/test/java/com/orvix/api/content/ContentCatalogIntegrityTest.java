package com.orvix.api.content;

import com.orvix.api.config.JwtService;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Guards the seeded content catalogue (Flyway migrations): every live company is branded, matchable by
 * onboarding and has enough complete tickets that engineers don't run out.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Testcontainers
class ContentCatalogIntegrityTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void configureProperties(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired JdbcTemplate jdbc;
    @Autowired MockMvc mockMvc;
    @Autowired UserRepository userRepository;
    @Autowired JwtService jwtService;

    @Test
    void everyPublishedCompanyIsBrandedMatchableAndHasEnoughCompleteTickets() {
        List<Map<String, Object>> companies = jdbc.queryForList(
                "SELECT id, name, industry, brand_color, tagline FROM companies WHERE publication = 'PUBLISHED'");
        assertThat(companies).hasSizeGreaterThanOrEqualTo(13);
        assertThat(companies.stream().map(c -> c.get("industry")).distinct().count()).isGreaterThanOrEqualTo(11);

        for (Map<String, Object> c : companies) {
            String name = (String) c.get("name");
            assertThat(AdminCompanyService.INDUSTRIES).as(name + " industry").contains((String) c.get("industry"));
            assertThat((String) c.get("tagline")).as(name + " tagline").isNotBlank();
            assertThat(AdminCompanyService.contrastWithWhite((String) c.get("brand_color"))).as(name + " brand contrast").isGreaterThanOrEqualTo(4.5);
            Long tickets = jdbc.queryForObject("""
                    SELECT count(*) FROM work_assignments wa JOIN sprints s ON s.id = wa.sprint_id JOIN teams t ON t.id = s.team_id
                    WHERE t.company_id = ? AND wa.publication = 'PUBLISHED'
                      AND (SELECT count(*) FROM acceptance_criteria a WHERE a.work_assignment_id = wa.id) >= 2
                      AND EXISTS (SELECT 1 FROM completion_requirements r WHERE r.work_assignment_id = wa.id)""",
                    Long.class, c.get("id"));
            assertThat(tickets).as(name + " complete published tickets").isGreaterThanOrEqualTo(10);
        }

        assertThat(jdbc.queryForList("SELECT DISTINCT brand_color FROM companies WHERE publication = 'PUBLISHED'"))
                .as("brand colours are distinct").hasSize(companies.size());
        assertThat(jdbc.queryForObject(
                "SELECT count(*) FROM incident_scenarios WHERE symptoms ILIKE '%stripe%' OR expected_root_cause ILIKE '%stripe%'", Long.class))
                .as("no real provider names").isZero();
    }

    @Test
    void onboardingPlacesEngineersByTheIndustryTheyChose() throws Exception {
        assertThat(onboard("Python", "Healthcare")).isEqualTo("Medora");
        assertThat(onboard("Python", "Artificial Intelligence")).isIn("Cognivo", "Parley AI", "Labelstack");
        assertThat(onboard("Go", "Energy")).isEqualTo("Jua Power");
        assertThat(onboard("Java", "FinTech")).isEqualTo("PayFlow");
    }

    private String onboard(String technology, String industry) throws Exception {
        User u = userRepository.save(new User(UUID.randomUUID(), "match-" + UUID.randomUUID() + "@orvix.test", "hash",
                "Eng", "Tester", true, Role.ENGINEER, LocalDateTime.now()));
        String body = mockMvc.perform(post("/api/v1/journey/onboarding")
                        .header("Authorization", "Bearer " + jwtService.generateToken(u))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"technologies\":[\"" + technology + "\"],\"interests\":[\"APIs\"],\"industries\":[\"" + industry
                                + "\"],\"experienceLevel\":\"Beginner\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.brandColor").exists())
                .andReturn().getResponse().getContentAsString();
        return new com.fasterxml.jackson.databind.ObjectMapper().readTree(body).get("companyName").asText();
    }
}

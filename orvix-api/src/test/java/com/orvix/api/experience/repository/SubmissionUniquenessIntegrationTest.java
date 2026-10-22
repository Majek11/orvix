package com.orvix.api.experience.repository;

import com.orvix.api.experience.entity.Experience;
import com.orvix.api.experience.entity.Submission;
import com.orvix.api.identity.entity.Role;
import com.orvix.api.identity.entity.User;
import com.orvix.api.identity.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.time.LocalDateTime;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * F9: verifies the database-level unique constraint (V32) actually rejects a duplicate
 * (user, experience) submission. This is the backstop the racing check-then-insert code relies on.
 */
@SpringBootTest
@Testcontainers
class SubmissionUniquenessIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16-alpine");

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    @Autowired private SubmissionRepository submissionRepository;
    @Autowired private ExperienceRepository experienceRepository;
    @Autowired private UserRepository userRepository;

    @Test
    void secondSubmissionForSameUserAndExperienceIsRejectedByDatabase() {
        User user = userRepository.save(new User(UUID.randomUUID(), "dup-" + UUID.randomUUID() + "@t.io", "hash", null, null, true, Role.ENGINEER, LocalDateTime.now()));
        Experience exp = experienceRepository.save(new Experience(UUID.randomUUID(),
                "Exp", "Prompt", LocalDateTime.now()));

        submissionRepository.saveAndFlush(new Submission(UUID.randomUUID(), user.getId(), exp.getId(), "first", LocalDateTime.now()));

        assertThatThrownBy(() -> submissionRepository.saveAndFlush(
                new Submission(UUID.randomUUID(), user.getId(), exp.getId(), "second", LocalDateTime.now())))
                .isInstanceOf(DataIntegrityViolationException.class);

        assertThat(submissionRepository.findByUserId(user.getId())).hasSize(1);
    }
}

package com.orvix.api.starter;

import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class StarterGeneratorTest {

    private static StarterGenerator.Spec spec(String language, String framework, List<String> criteria) {
        return new StarterGenerator.Spec("HLR-101: Validate \"GPS\" pings", "Summary.", "Biz.", "Eng.", "Do it.", criteria,
                List.of(new StarterGenerator.Note("Staff Engineer", "Keep it simple.")), List.of("Open a PR."), "Haulr", "Dispatch",
                "orvix-hlr-101-validate-gps-pings", language, framework, "BEGINNER", 90);
    }

    @Test
    void picksTheTemplateFromTheRepositoryLanguage() {
        assertThat(StarterLanguage.detect("Go 1.23", "chi")).isEqualTo(StarterLanguage.GO);
        assertThat(StarterLanguage.detect("TypeScript 5.5", "Fastify (Node.js)")).isEqualTo(StarterLanguage.TYPESCRIPT);
        assertThat(StarterLanguage.detect("Kotlin 2.0", "Ktor")).isEqualTo(StarterLanguage.KOTLIN);
        assertThat(StarterLanguage.detect("Java 21", "Spring Boot 3")).isEqualTo(StarterLanguage.JAVA);
        assertThat(StarterLanguage.detect("Rust 1.80", "Axum")).isEqualTo(StarterLanguage.RUST);
        assertThat(StarterLanguage.detect("C++20", "CMake")).isEqualTo(StarterLanguage.CPP);
        assertThat(StarterLanguage.detect("Python 3.12", "Django")).isEqualTo(StarterLanguage.PYTHON);
        assertThat(StarterLanguage.detect(null, null)).isEqualTo(StarterLanguage.PYTHON);
    }

    @Test
    void everyCriterionGetsAFailingTestAndItsOwnNamedCheck() {
        List<String> criteria = List.of("Rejects lat > 90 with \"reason\".", "Drops duplicates; it's $cheap {fast}.", "p95 < 50ms */");
        for (StarterLanguage lang : StarterLanguage.values()) {
            Map<String, String> files = StarterGenerator.generate(spec(lang.label(), null, criteria));
            String workflow = files.get(StarterGenerator.WORKFLOW_PATH);
            assertThat(workflow).as(lang + " workflow").contains("name: " + StarterGenerator.WORKFLOW_NAME)
                    .contains("- name: Build").contains("- name: Health check")
                    .contains("'Criterion 1: Rejects lat > 90 with \"reason\".'")
                    .contains("'Criterion 2: Drops duplicates; it''s $cheap {fast}.'")
                    .contains("'Criterion 3: p95 < 50ms */'");
            String all = String.join("\n", files.values());
            assertThat(all.split("Write this test", -1).length - 1).as(lang + " failing tests").isEqualTo(3);
            assertThat(files.get("README.md")).contains("- [ ] **Criterion 3:**").contains("Haulr is a fictional company");
        }
    }

    @Test
    void stringLiteralsAreEscaped() {
        assertThat(StarterGenerator.dq("say \"hi\"\\ now\nplease")).isEqualTo("\"say \\\"hi\\\"\\\\ now please\"");
        assertThat(StarterGenerator.yamlString("it's")).isEqualTo("'it''s'");
        assertThat(StarterService.repoName("HLR-101: Validate GPS pings")).isEqualTo("orvix-hlr-101-validate-gps-pings");
        assertThat(StarterService.repoName("X".repeat(200))).hasSizeLessThanOrEqualTo(60);
    }
}

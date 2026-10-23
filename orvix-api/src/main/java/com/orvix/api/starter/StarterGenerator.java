package com.orvix.api.starter;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/**
 * Generates a ticket's starter repository: a small skeleton in the ticket's language with a passing
 * health test, one failing test per acceptance criterion (the engineer replaces each with a real test
 * and makes it pass), the ticket brief as README.md, and a GitHub Actions workflow that runs every
 * criterion as its own named step ("Criterion 2: ...") so Orvix can show per-criterion results.
 *
 * <p>Everything is plain text (no binaries, no generated lockfiles), so it can be committed through the
 * GitHub API in one commit. Step names are the contract with {@link StarterChecks}: "Build",
 * "Health check" and "Criterion N: ...".
 */
public final class StarterGenerator {

    public static final String WORKFLOW_NAME = "Orvix checks";
    public static final String WORKFLOW_PATH = ".github/workflows/orvix-checks.yml";

    private StarterGenerator() {}

    public record Note(String authorRole, String content) {}

    public record Spec(String ticketTitle, String summary, String businessContext, String engineeringContext, String requirements,
                       List<String> criteria, List<Note> notes, List<String> completionRequirements, String companyName,
                       String teamName, String repositoryName, String repositoryLanguage, String repositoryFramework,
                       String difficulty, Integer estimatedMinutes) {}

    /** path -> file content, in a stable order. */
    public static Map<String, String> generate(Spec spec) {
        StarterLanguage lang = StarterLanguage.detect(spec.repositoryLanguage(), spec.repositoryFramework());
        List<String> criteria = spec.criteria().isEmpty() ? List.of("The change works as the ticket describes.") : spec.criteria();
        Map<String, String> files = new LinkedHashMap<>();
        files.put("README.md", readme(spec, lang, criteria));
        switch (lang) {
            case PYTHON -> python(files, criteria);
            case GO -> go(files, criteria, spec.repositoryName());
            case TYPESCRIPT -> typescript(files, criteria, spec.repositoryName());
            case JAVA -> java(files, criteria);
            case KOTLIN -> kotlin(files, criteria);
            case RUST -> rust(files, criteria, spec.repositoryName());
            case CPP -> cpp(files, criteria);
        }
        files.put(WORKFLOW_PATH, workflow(lang, criteria));
        return files;
    }

    // ── README ───────────────────────────────────────────────────────────────

    private static String readme(Spec s, StarterLanguage lang, List<String> criteria) {
        StringBuilder r = new StringBuilder();
        r.append("# ").append(s.ticketTitle()).append("\n\n");
        r.append("> Orvix sprint ticket at **").append(s.companyName()).append("**");
        if (s.teamName() != null) r.append(", ").append(s.teamName());
        r.append(". ").append(humanise(s.difficulty()));
        if (s.estimatedMinutes() != null) r.append(", about ").append(s.estimatedMinutes()).append(" minutes");
        r.append(".\n> ").append(s.companyName()).append(" is a fictional company; this repository is your own.\n\n");
        section(r, "Summary", s.summary());
        section(r, "Business context", s.businessContext());
        section(r, "Engineering context", s.engineeringContext());
        section(r, "Requirements", s.requirements());
        r.append("## Acceptance criteria\n\n");
        r.append("Each criterion has a failing test waiting for you. Replace it with a real test that proves the criterion, ")
                .append("then write the code that makes it pass. Every push runs them as separate checks, shown in your Orvix workspace.\n\n");
        for (int i = 0; i < criteria.size(); i++) {
            r.append("- [ ] **Criterion ").append(i + 1).append(":** ").append(criteria.get(i))
                    .append(" — `").append(testName(lang, i + 1)).append("`\n");
        }
        r.append('\n');
        if (!s.notes().isEmpty()) {
            r.append("## Notes from the team\n\n");
            for (Note n : s.notes()) {
                r.append("> ").append(n.content().replace("\n", "\n> "));
                if (n.authorRole() != null && !n.authorRole().isBlank()) r.append("\n> — ").append(n.authorRole());
                r.append("\n\n");
            }
        }
        if (!s.completionRequirements().isEmpty()) {
            r.append("## Definition of done\n\n");
            for (String c : s.completionRequirements()) r.append("- ").append(c).append('\n');
            r.append('\n');
        }
        r.append("## Run it locally\n\n```sh\n").append(localCommands(lang)).append("```\n\n");
        r.append("The ticket names ").append(s.repositoryLanguage() == null ? lang.label() : s.repositoryLanguage());
        if (s.repositoryFramework() != null && !s.repositoryFramework().isBlank()) r.append(" with ").append(s.repositoryFramework());
        r.append(". The skeleton is deliberately small: add the framework and libraries you need.\n\n");
        r.append("## When you're done\n\nOpen a pull request into `main` and submit its link in your Orvix workspace. ")
                .append("Reviewers read your tests to check they really prove each criterion.\n");
        return r.toString();
    }

    private static void section(StringBuilder r, String title, String body) {
        if (body == null || body.isBlank()) return;
        r.append("## ").append(title).append("\n\n").append(body.strip()).append("\n\n");
    }

    private static String localCommands(StarterLanguage lang) {
        return switch (lang) {
            case PYTHON -> "python -m venv .venv && . .venv/bin/activate\npip install -r requirements.txt\npytest\n";
            case GO -> "go test ./...\n";
            case TYPESCRIPT -> "npm install\nnpm test\n";
            case JAVA, KOTLIN -> "mvn test\n";
            case RUST -> "cargo test\n";
            case CPP -> "cmake -S . -B build && cmake --build build\n./build/orvix_tests\n";
        };
    }

    /** The test that stands for criterion n, as named in the README. */
    static String testName(StarterLanguage lang, int n) {
        return switch (lang) {
            case PYTHON -> "tests/test_acceptance.py::test_criterion_" + n;
            case GO -> "TestCriterion" + n;
            case TYPESCRIPT -> "test/acceptance.test.ts › criterion " + n;
            case JAVA, KOTLIN -> "AcceptanceTest.criterion" + n;
            case RUST -> "tests/acceptance.rs::criterion_" + n;
            case CPP -> "Acceptance.Criterion" + n;
        };
    }

    // ── Workflow ─────────────────────────────────────────────────────────────

    static String workflow(StarterLanguage lang, List<String> criteria) {
        StringBuilder w = new StringBuilder();
        w.append("# Generated by Orvix. Each acceptance criterion runs as its own step, so your workspace can show\n")
                .append("# which ones pass. Keep the step names; change the commands if you restructure the project.\n")
                .append("name: ").append(WORKFLOW_NAME).append('\n')
                .append("on:\n  push:\n  pull_request:\n  workflow_dispatch:\n")
                .append("jobs:\n  checks:\n    runs-on: ubuntu-latest\n    timeout-minutes: 20\n    steps:\n")
                .append("      - uses: actions/checkout@v4\n");
        w.append(setup(lang));
        w.append("      - name: Build\n        id: build\n        run: ").append(buildCommand(lang)).append('\n');
        String when = "        if: ${{ !cancelled() && steps.build.outcome == 'success' }}\n";
        w.append("      - name: Health check\n").append(when).append("        run: ").append(healthCommand(lang)).append('\n');
        for (int i = 0; i < criteria.size(); i++) {
            int n = i + 1;
            w.append("      - name: ").append(yamlString("Criterion " + n + ": " + shorten(criteria.get(i), 70))).append('\n')
                    .append(when).append("        run: ").append(criterionCommand(lang, n)).append('\n');
        }
        return w.toString();
    }

    private static String setup(StarterLanguage lang) {
        return switch (lang) {
            case PYTHON -> "      - uses: actions/setup-python@v5\n        with:\n          python-version: '3.12'\n"
                    + "      - run: pip install -r requirements.txt\n";
            case GO -> "      - uses: actions/setup-go@v5\n        with:\n          go-version: '1.23'\n";
            case TYPESCRIPT -> "      - uses: actions/setup-node@v4\n        with:\n          node-version: '22'\n      - run: npm install\n";
            case JAVA, KOTLIN -> "      - uses: actions/setup-java@v4\n        with:\n          distribution: temurin\n          java-version: '21'\n          cache: maven\n";
            case RUST -> "      - uses: dtolnay/rust-toolchain@stable\n";
            case CPP -> "      - run: sudo apt-get update -q && sudo apt-get install -y -q cmake g++\n";
        };
    }

    private static String buildCommand(StarterLanguage lang) {
        return switch (lang) {
            case PYTHON -> "python -m compileall -q app";
            case GO -> "go vet ./... && go build ./...";
            case TYPESCRIPT -> "npx tsc --noEmit";
            case JAVA, KOTLIN -> "mvn -B -q -DskipTests package";
            case RUST -> "cargo build --all-targets";
            case CPP -> "cmake -S . -B build && cmake --build build -j";
        };
    }

    private static String healthCommand(StarterLanguage lang) {
        return switch (lang) {
            case PYTHON -> "pytest -q tests/test_health.py";
            case GO -> "go test -run '^TestHealth$' ./...";
            case TYPESCRIPT -> "npx vitest run test/health.test.ts";
            case JAVA, KOTLIN -> "mvn -B -q test -Dtest=HealthTest -Dsurefire.failIfNoSpecifiedTests=false";
            case RUST -> "cargo test --lib";
            case CPP -> "./build/orvix_tests --gtest_filter='Health.*'";
        };
    }

    private static String criterionCommand(StarterLanguage lang, int n) {
        return switch (lang) {
            case PYTHON -> "pytest -q tests/test_acceptance.py::test_criterion_" + n;
            case GO -> "go test -run '^TestCriterion" + n + "$' ./...";
            case TYPESCRIPT -> "npx vitest run test/acceptance.test.ts -t 'criterion " + n + ":'";
            case JAVA, KOTLIN -> "mvn -B -q test -Dtest='AcceptanceTest#criterion" + n + "' -Dsurefire.failIfNoSpecifiedTests=false";
            case RUST -> "cargo test --test acceptance -- --exact criterion_" + n;
            case CPP -> "./build/orvix_tests --gtest_filter='Acceptance.Criterion" + n + "'";
        };
    }

    // ── Python ───────────────────────────────────────────────────────────────

    private static void python(Map<String, String> f, List<String> criteria) {
        f.put(".gitignore", "__pycache__/\n.venv/\n.pytest_cache/\n");
        f.put("requirements.txt", "fastapi==0.115.4\nhttpx==0.27.2\npytest==8.3.3\nuvicorn==0.32.0\n");
        f.put("pytest.ini", "[pytest]\ntestpaths = tests\npythonpath = .\n");
        f.put("app/__init__.py", "");
        f.put("app/main.py", """
                from fastapi import FastAPI

                app = FastAPI()


                @app.get("/health")
                def health() -> dict:
                    return {"status": "ok"}
                """);
        f.put("tests/__init__.py", "");
        f.put("tests/test_health.py", """
                from fastapi.testclient import TestClient

                from app.main import app


                def test_health():
                    response = TestClient(app).get("/health")
                    assert response.status_code == 200
                    assert response.json() == {"status": "ok"}
                """);
        StringBuilder t = new StringBuilder("\"\"\"One test per acceptance criterion. Replace each failure with a real test.\"\"\"\nimport pytest\n");
        for (int i = 0; i < criteria.size(); i++) {
            t.append("\n\ndef test_criterion_").append(i + 1).append("():\n")
                    .append("    # ").append(oneLine(criteria.get(i))).append('\n')
                    .append("    pytest.fail(").append(dq("Write this test: " + oneLine(criteria.get(i)))).append(")\n");
        }
        f.put("tests/test_acceptance.py", t.toString());
    }

    // ── Go ───────────────────────────────────────────────────────────────────

    private static void go(Map<String, String> f, List<String> criteria, String repoName) {
        f.put(".gitignore", "/bin/\n");
        f.put("go.mod", "module " + slug(repoName) + "\n\ngo 1.23\n");
        f.put("main.go", """
                package main

                import (
                	"log"
                	"net/http"
                )

                func newMux() *http.ServeMux {
                	mux := http.NewServeMux()
                	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
                		w.Header().Set("Content-Type", "application/json")
                		w.Write([]byte(`{"status":"ok"}`))
                	})
                	return mux
                }

                func main() {
                	log.Fatal(http.ListenAndServe(":8080", newMux()))
                }
                """);
        f.put("main_test.go", """
                package main

                import (
                	"net/http"
                	"net/http/httptest"
                	"testing"
                )

                func TestHealth(t *testing.T) {
                	rec := httptest.NewRecorder()
                	newMux().ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/health", nil))
                	if rec.Code != http.StatusOK {
                		t.Fatalf("status = %d, want 200", rec.Code)
                	}
                }
                """);
        StringBuilder t = new StringBuilder("package main\n\n// One test per acceptance criterion. Replace each failure with a real test.\n\nimport \"testing\"\n");
        for (int i = 0; i < criteria.size(); i++) {
            t.append("\n// ").append(oneLine(criteria.get(i))).append('\n')
                    .append("func TestCriterion").append(i + 1).append("(t *testing.T) {\n")
                    .append("\tt.Fatal(").append(dq("Write this test: " + oneLine(criteria.get(i)))).append(")\n}\n");
        }
        f.put("acceptance_test.go", t.toString());
    }

    // ── TypeScript ───────────────────────────────────────────────────────────

    private static void typescript(Map<String, String> f, List<String> criteria, String repoName) {
        f.put(".gitignore", "node_modules/\ndist/\n");
        f.put("package.json", """
                {
                  "name": "%s",
                  "private": true,
                  "type": "module",
                  "scripts": {
                    "build": "tsc",
                    "start": "node dist/server.js",
                    "test": "vitest run"
                  },
                  "dependencies": {
                    "fastify": "5.1.0"
                  },
                  "devDependencies": {
                    "@types/node": "22.9.0",
                    "typescript": "5.6.3",
                    "vitest": "2.1.4"
                  }
                }
                """.formatted(slug(repoName)));
        f.put("tsconfig.json", """
                {
                  "compilerOptions": {
                    "target": "ES2022",
                    "module": "NodeNext",
                    "moduleResolution": "NodeNext",
                    "strict": true,
                    "outDir": "dist",
                    "rootDir": ".",
                    "skipLibCheck": true
                  },
                  "include": ["src", "test"]
                }
                """);
        f.put("src/app.ts", """
                import Fastify from "fastify";

                export function buildApp() {
                  const app = Fastify();
                  app.get("/health", async () => ({ status: "ok" }));
                  return app;
                }
                """);
        f.put("src/server.ts", """
                import { buildApp } from "./app.js";

                await buildApp().listen({ port: 8080, host: "0.0.0.0" });
                """);
        f.put("test/health.test.ts", """
                import { expect, test } from "vitest";
                import { buildApp } from "../src/app.js";

                test("health", async () => {
                  const response = await buildApp().inject({ method: "GET", url: "/health" });
                  expect(response.statusCode).toBe(200);
                  expect(response.json()).toEqual({ status: "ok" });
                });
                """);
        StringBuilder t = new StringBuilder("// One test per acceptance criterion. Replace each failure with a real test.\nimport { test } from \"vitest\";\n");
        for (int i = 0; i < criteria.size(); i++) {
            String name = "criterion " + (i + 1) + ": " + shorten(criteria.get(i), 80);
            t.append("\ntest(").append(dq(name)).append(", () => {\n")
                    .append("  throw new Error(").append(dq("Write this test: " + oneLine(criteria.get(i)))).append(");\n});\n");
        }
        f.put("test/acceptance.test.ts", t.toString());
    }

    // ── Java (Spring Boot) ───────────────────────────────────────────────────

    private static void java(Map<String, String> f, List<String> criteria) {
        f.put(".gitignore", "target/\n.idea/\n");
        f.put("pom.xml", """
                <?xml version="1.0" encoding="UTF-8"?>
                <project xmlns="http://maven.apache.org/POM/4.0.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
                  <modelVersion>4.0.0</modelVersion>
                  <parent>
                    <groupId>org.springframework.boot</groupId>
                    <artifactId>spring-boot-starter-parent</artifactId>
                    <version>3.4.13</version>
                    <relativePath/>
                  </parent>
                  <groupId>dev.orvix</groupId>
                  <artifactId>starter</artifactId>
                  <version>0.0.1</version>
                  <properties>
                    <java.version>21</java.version>
                  </properties>
                  <dependencies>
                    <dependency>
                      <groupId>org.springframework.boot</groupId>
                      <artifactId>spring-boot-starter-web</artifactId>
                    </dependency>
                    <dependency>
                      <groupId>org.springframework.boot</groupId>
                      <artifactId>spring-boot-starter-test</artifactId>
                      <scope>test</scope>
                    </dependency>
                  </dependencies>
                  <build>
                    <plugins>
                      <plugin>
                        <groupId>org.springframework.boot</groupId>
                        <artifactId>spring-boot-maven-plugin</artifactId>
                      </plugin>
                    </plugins>
                  </build>
                </project>
                """);
        f.put("src/main/java/dev/orvix/starter/Application.java", """
                package dev.orvix.starter;

                import java.util.Map;
                import org.springframework.boot.SpringApplication;
                import org.springframework.boot.autoconfigure.SpringBootApplication;
                import org.springframework.web.bind.annotation.GetMapping;
                import org.springframework.web.bind.annotation.RestController;

                @SpringBootApplication
                @RestController
                public class Application {

                    public static void main(String[] args) {
                        SpringApplication.run(Application.class, args);
                    }

                    @GetMapping("/health")
                    Map<String, String> health() {
                        return Map.of("status", "ok");
                    }
                }
                """);
        f.put("src/test/java/dev/orvix/starter/HealthTest.java", """
                package dev.orvix.starter;

                import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
                import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
                import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

                import org.junit.jupiter.api.Test;
                import org.springframework.beans.factory.annotation.Autowired;
                import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
                import org.springframework.test.web.servlet.MockMvc;

                @WebMvcTest(Application.class)
                class HealthTest {

                    @Autowired
                    MockMvc mvc;

                    @Test
                    void health() throws Exception {
                        mvc.perform(get("/health")).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("ok"));
                    }
                }
                """);
        StringBuilder t = new StringBuilder("""
                package dev.orvix.starter;

                import static org.junit.jupiter.api.Assertions.fail;

                import org.junit.jupiter.api.Test;

                /** One test per acceptance criterion. Replace each failure with a real test. */
                class AcceptanceTest {
                """);
        for (int i = 0; i < criteria.size(); i++) {
            t.append("\n    /** ").append(oneLine(criteria.get(i)).replace("*/", "* /")).append(" */\n")
                    .append("    @Test\n    void criterion").append(i + 1).append("() {\n")
                    .append("        fail(").append(dq("Write this test: " + oneLine(criteria.get(i)))).append(");\n    }\n");
        }
        f.put("src/test/java/dev/orvix/starter/AcceptanceTest.java", t.append("}\n").toString());
    }

    // ── Kotlin (plain JVM, JDK HTTP server) ──────────────────────────────────

    private static void kotlin(Map<String, String> f, List<String> criteria) {
        f.put(".gitignore", "target/\n.idea/\n");
        f.put("pom.xml", """
                <?xml version="1.0" encoding="UTF-8"?>
                <project xmlns="http://maven.apache.org/POM/4.0.0" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
                         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 https://maven.apache.org/xsd/maven-4.0.0.xsd">
                  <modelVersion>4.0.0</modelVersion>
                  <groupId>dev.orvix</groupId>
                  <artifactId>starter</artifactId>
                  <version>0.0.1</version>
                  <properties>
                    <kotlin.version>2.0.21</kotlin.version>
                    <maven.compiler.release>21</maven.compiler.release>
                    <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
                  </properties>
                  <dependencies>
                    <dependency>
                      <groupId>org.jetbrains.kotlin</groupId>
                      <artifactId>kotlin-stdlib</artifactId>
                      <version>${kotlin.version}</version>
                    </dependency>
                    <dependency>
                      <groupId>org.junit.jupiter</groupId>
                      <artifactId>junit-jupiter</artifactId>
                      <version>5.11.3</version>
                      <scope>test</scope>
                    </dependency>
                  </dependencies>
                  <build>
                    <sourceDirectory>src/main/kotlin</sourceDirectory>
                    <testSourceDirectory>src/test/kotlin</testSourceDirectory>
                    <plugins>
                      <plugin>
                        <groupId>org.jetbrains.kotlin</groupId>
                        <artifactId>kotlin-maven-plugin</artifactId>
                        <version>${kotlin.version}</version>
                        <configuration>
                          <jvmTarget>21</jvmTarget>
                        </configuration>
                        <executions>
                          <execution><id>compile</id><goals><goal>compile</goal></goals></execution>
                          <execution><id>test-compile</id><goals><goal>test-compile</goal></goals></execution>
                        </executions>
                      </plugin>
                      <plugin>
                        <groupId>org.apache.maven.plugins</groupId>
                        <artifactId>maven-surefire-plugin</artifactId>
                        <version>3.5.2</version>
                      </plugin>
                    </plugins>
                  </build>
                </project>
                """);
        f.put("src/main/kotlin/Main.kt", """
                import com.sun.net.httpserver.HttpServer
                import java.net.InetSocketAddress

                fun health(): String = "{\\"status\\":\\"ok\\"}"

                fun main() {
                    val server = HttpServer.create(InetSocketAddress(8080), 0)
                    server.createContext("/health") { exchange ->
                        val body = health().toByteArray()
                        exchange.responseHeaders.add("Content-Type", "application/json")
                        exchange.sendResponseHeaders(200, body.size.toLong())
                        exchange.responseBody.use { it.write(body) }
                    }
                    server.start()
                }
                """);
        f.put("src/test/kotlin/HealthTest.kt", """
                import org.junit.jupiter.api.Assertions.assertEquals
                import org.junit.jupiter.api.Test

                class HealthTest {
                    @Test
                    fun returnsOk() {
                        assertEquals("{\\"status\\":\\"ok\\"}", health())
                    }
                }
                """);
        StringBuilder t = new StringBuilder("""
                import org.junit.jupiter.api.Assertions.fail
                import org.junit.jupiter.api.Test

                /** One test per acceptance criterion. Replace each failure with a real test. */
                class AcceptanceTest {
                """);
        for (int i = 0; i < criteria.size(); i++) {
            t.append("\n    /** ").append(oneLine(criteria.get(i)).replace("*/", "* /")).append(" */\n")
                    .append("    @Test\n    fun criterion").append(i + 1).append("() {\n")
                    .append("        fail<Unit>(").append(dq("Write this test: " + oneLine(criteria.get(i))).replace("$", "\\$")).append(")\n    }\n");
        }
        f.put("src/test/kotlin/AcceptanceTest.kt", t.append("}\n").toString());
    }

    // ── Rust ─────────────────────────────────────────────────────────────────

    private static void rust(Map<String, String> f, List<String> criteria, String repoName) {
        String crate = slug(repoName).replace('-', '_');
        f.put(".gitignore", "/target\n");
        f.put("Cargo.toml", "[package]\nname = \"" + crate + "\"\nversion = \"0.1.0\"\nedition = \"2021\"\n\n[dependencies]\n");
        f.put("src/lib.rs", """
                /// The service's health payload. Add your modules next to it.
                pub fn health() -> &'static str {
                    r#"{"status":"ok"}"#
                }

                #[cfg(test)]
                mod tests {
                    #[test]
                    fn health() {
                        assert_eq!(super::health(), r#"{"status":"ok"}"#);
                    }
                }
                """);
        StringBuilder t = new StringBuilder("//! One test per acceptance criterion. Replace each failure with a real test.\n");
        for (int i = 0; i < criteria.size(); i++) {
            t.append("\n/// ").append(oneLine(criteria.get(i))).append('\n')
                    .append("#[test]\nfn criterion_").append(i + 1).append("() {\n")
                    .append("    panic!(").append(dq("Write this test: " + oneLine(criteria.get(i))).replace("{", "{{").replace("}", "}}")).append(");\n}\n");
        }
        f.put("tests/acceptance.rs", t.toString());
    }

    // ── C++ ──────────────────────────────────────────────────────────────────

    private static void cpp(Map<String, String> f, List<String> criteria) {
        f.put(".gitignore", "build/\n");
        f.put("CMakeLists.txt", """
                cmake_minimum_required(VERSION 3.20)
                project(orvix_starter CXX)
                set(CMAKE_CXX_STANDARD 20)
                set(CMAKE_CXX_STANDARD_REQUIRED ON)

                include(FetchContent)
                FetchContent_Declare(googletest URL https://github.com/google/googletest/archive/refs/tags/v1.15.2.tar.gz)
                set(gtest_force_shared_crt ON CACHE BOOL "" FORCE)
                FetchContent_MakeAvailable(googletest)

                add_library(service src/health.cpp)
                target_include_directories(service PUBLIC src)

                add_executable(orvix_tests tests/health_test.cpp tests/acceptance_test.cpp)
                target_link_libraries(orvix_tests PRIVATE service GTest::gtest_main)
                """);
        f.put("src/health.hpp", "#pragma once\n#include <string>\n\nstd::string health();\n");
        f.put("src/health.cpp", "#include \"health.hpp\"\n\nstd::string health() { return R\"({\"status\":\"ok\"})\"; }\n");
        f.put("tests/health_test.cpp", """
                #include <gtest/gtest.h>
                #include "health.hpp"

                TEST(Health, ReturnsOk) { EXPECT_EQ(health(), R"({"status":"ok"})"); }
                """);
        StringBuilder t = new StringBuilder("// One test per acceptance criterion. Replace each failure with a real test.\n#include <gtest/gtest.h>\n");
        for (int i = 0; i < criteria.size(); i++) {
            t.append("\n// ").append(oneLine(criteria.get(i))).append('\n')
                    .append("TEST(Acceptance, Criterion").append(i + 1).append(") {\n")
                    .append("    FAIL() << ").append(dq("Write this test: " + oneLine(criteria.get(i)))).append(";\n}\n");
        }
        f.put("tests/acceptance_test.cpp", t.toString());
    }

    // ── helpers ──────────────────────────────────────────────────────────────

    /** A double-quoted string literal valid in Python, Go, TypeScript, Java, Kotlin (after $ escaping), Rust and C++. */
    static String dq(String s) {
        StringBuilder out = new StringBuilder("\"");
        for (char c : s.toCharArray()) {
            switch (c) {
                case '\\' -> out.append("\\\\");
                case '"' -> out.append("\\\"");
                case '\n', '\r', '\t' -> out.append(' ');
                default -> {
                    if (c < 0x20) continue;
                    out.append(c);
                }
            }
        }
        return out.append('"').toString();
    }

    /** A single-quoted YAML scalar. */
    static String yamlString(String s) {
        return "'" + oneLine(s).replace("'", "''") + "'";
    }

    static String oneLine(String s) {
        return s == null ? "" : s.replaceAll("\\s+", " ").trim();
    }

    static String shorten(String s, int max) {
        String one = oneLine(s);
        return one.length() <= max ? one : one.substring(0, max - 1).trim() + "…";
    }

    /** "TASK-310: Make refunds idempotent" -> "task-310-make-refunds-idempotent". */
    public static String slug(String s) {
        String out = s == null ? "" : s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
        return out.isEmpty() ? "orvix-starter" : out;
    }

    private static String humanise(String v) {
        if (v == null || v.isBlank()) return "";
        String s = v.replace('_', ' ').toLowerCase(Locale.ROOT);
        return Character.toUpperCase(s.charAt(0)) + s.substring(1);
    }
}

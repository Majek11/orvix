# ──────────────────────────────────────────────
# Stage 1 – Build the fat JAR with Maven
# ──────────────────────────────────────────────
FROM eclipse-temurin:21-jdk-alpine AS build

WORKDIR /workspace

# Copy Maven wrapper and POM first (layer-cache friendly)
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./

# Download dependencies (cached unless pom.xml changes)
RUN ./mvnw dependency:go-offline -B

# Copy source and build, skipping tests (tests run in CI, not during image build)
COPY src/ src/
RUN ./mvnw package -DskipTests -B

# ──────────────────────────────────────────────
# Stage 2 – Slim runtime image
# ──────────────────────────────────────────────
FROM eclipse-temurin:21-jre-alpine AS runtime

WORKDIR /app

# Copy only the fat JAR produced by spring-boot-maven-plugin
COPY --from=build /workspace/target/*.jar app.jar

# The host injects PORT; application-prod.yml binds server.port to ${PORT:8080}.
# Don't set SERVER_PORT here: it would take precedence and ignore the host's PORT.
# Activate the prod profile by default (reads application-prod.yml → Neon DB)
ENV SPRING_PROFILES_ACTIVE=prod
EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]

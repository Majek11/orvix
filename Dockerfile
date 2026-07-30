# ──────────────────────────────────────────────
# Stage 1 – Build the fat JAR with Maven
# ──────────────────────────────────────────────
FROM eclipse-temurin:21-jdk-alpine AS build

WORKDIR /workspace

# Copy Maven wrapper and POM first (layer-cache friendly)
COPY orvix-api/.mvn/ .mvn/
COPY orvix-api/mvnw orvix-api/pom.xml ./

# Download dependencies (cached unless pom.xml changes)
RUN ./mvnw dependency:go-offline -B

# Copy source and build, skipping tests
COPY orvix-api/src/ src/
RUN ./mvnw package -DskipTests -B

# ──────────────────────────────────────────────
# Stage 2 – Slim runtime image
# ──────────────────────────────────────────────
FROM eclipse-temurin:21-jre-alpine AS runtime

WORKDIR /app

COPY --from=build /workspace/target/*.jar app.jar

# Render injects PORT; Spring Boot reads SERVER_PORT
ENV SERVER_PORT=8080
# Activate the prod profile by default (reads application-prod.yml → Neon DB)
ENV SPRING_PROFILES_ACTIVE=prod
EXPOSE 8080

ENTRYPOINT ["java", "-Dspring.profiles.active=${SPRING_PROFILES_ACTIVE}", "-jar", "app.jar"]

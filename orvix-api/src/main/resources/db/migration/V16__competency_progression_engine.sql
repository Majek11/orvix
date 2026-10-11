-- V16__competency_progression_engine.sql
-- Database schema for Orvix Engineering Competency & Progression Engine (Vertical Slice 18)

-- 1. Competencies Definitions (Dynamic, extendable schema)
CREATE TABLE competencies (
    id UUID PRIMARY KEY,
    key VARCHAR(100) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    category VARCHAR(100) NOT NULL,
    description TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_competencies_key ON competencies(key);

-- 2. Competency Evidence Records
CREATE TABLE competency_evidence (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    competency_id UUID NOT NULL REFERENCES competencies(id) ON DELETE CASCADE,
    review_id UUID REFERENCES engineering_reviews(id) ON DELETE SET NULL,
    work_assignment_id UUID REFERENCES work_assignments(id) ON DELETE SET NULL,
    assessment_level VARCHAR(50) NOT NULL,
    observation TEXT NOT NULL,
    source VARCHAR(50) NOT NULL DEFAULT 'REVIEW',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_comp_evidence_user ON competency_evidence(user_id);
CREATE INDEX idx_comp_evidence_comp ON competency_evidence(competency_id);
CREATE INDEX idx_comp_evidence_review ON competency_evidence(review_id);

-- 3. Engineer Competency Profile (Current aggregate status per competency)
CREATE TABLE engineer_competency_profiles (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    competency_id UUID NOT NULL REFERENCES competencies(id) ON DELETE CASCADE,
    current_level VARCHAR(50) NOT NULL DEFAULT 'NOT_OBSERVED',
    evidence_count INT NOT NULL DEFAULT 0,
    last_evaluated_at TIMESTAMP WITH TIME ZONE,
    CONSTRAINT uk_user_competency UNIQUE (user_id, competency_id)
);

CREATE INDEX idx_eng_comp_prof_user ON engineer_competency_profiles(user_id);

-- 4. Progression Levels (Configurable engineering progression tiers)
CREATE TABLE progression_levels (
    id UUID PRIMARY KEY,
    level_key VARCHAR(100) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    rank_order INT NOT NULL UNIQUE,
    description TEXT,
    min_capable_competencies INT NOT NULL DEFAULT 0,
    min_total_evidence INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 5. Engineer Progression Status
CREATE TABLE engineer_progressions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE UNIQUE,
    current_level_key VARCHAR(100) NOT NULL REFERENCES progression_levels(level_key),
    achieved_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_eng_progression_user ON engineer_progressions(user_id);

-- 6. Seed Initial 12 Backend Engineering Competencies
INSERT INTO competencies (id, key, name, category, description) VALUES
(gen_random_uuid(), 'API_DESIGN', 'API Design', 'Architecture', 'Designing clear, intuitive, and maintainable REST/gRPC/GraphQL interfaces and schemas.'),
(gen_random_uuid(), 'DATABASE_ENGINEERING', 'Database Engineering', 'Data Systems', 'Designing relational schemas, writing efficient queries, index optimization, and transaction boundaries.'),
(gen_random_uuid(), 'TESTING', 'Testing', 'Quality Assurance', 'Writing meaningful unit, integration, and end-to-end tests for critical business paths.'),
(gen_random_uuid(), 'ERROR_HANDLING', 'Error Handling', 'Reliability', 'Handling edge cases, transient failures, validation, and structured error responses.'),
(gen_random_uuid(), 'SECURITY', 'Security', 'Application Security', 'Implementing authorization checks, input validation, secret management, and safe data handling.'),
(gen_random_uuid(), 'PERFORMANCE', 'Performance', 'Optimization', 'Identifying bottlenecks, memory/CPU optimization, caching, and algorithmic efficiency.'),
(gen_random_uuid(), 'SYSTEM_DESIGN', 'System Design', 'Architecture', 'Structuring service boundaries, decoupled components, domain modeling, and data flows.'),
(gen_random_uuid(), 'DEBUGGING', 'Debugging', 'Troubleshooting', 'Diagnosing runtime exceptions, investigating log traces, and fixing root causes.'),
(gen_random_uuid(), 'DISTRIBUTED_SYSTEMS', 'Distributed Systems', 'Infrastructure', 'Handling distributed transactions, messaging queues, idempotency, and eventual consistency.'),
(gen_random_uuid(), 'MAINTAINABILITY', 'Maintainability', 'Code Quality', 'Writing readable, well-structured, self-documenting code adhering to clean architecture.'),
(gen_random_uuid(), 'OBSERVABILITY', 'Observability', 'Operations', 'Adding audit logs, metrics, structured logging, and trace instrumentation.'),
(gen_random_uuid(), 'ENGINEERING_COMMUNICATION', 'Engineering Communication', 'Collaboration', 'Writing technical descriptions, pull request rationale, and responding to review feedback.');

-- 7. Seed Initial 4 Professional Progression Levels
INSERT INTO progression_levels (id, level_key, title, rank_order, description, min_capable_competencies, min_total_evidence) VALUES
(gen_random_uuid(), 'ENGINEERING_FOUNDATION', 'Engineering Foundation', 1, 'Starting engineering level focusing on core backend implementation basics.', 0, 0),
(gen_random_uuid(), 'ENGINEERING_CONTRIBUTOR', 'Engineering Contributor', 2, 'Demonstrated capability in core API, database, and error handling competencies.', 2, 3),
(gen_random_uuid(), 'INDEPENDENT_ENGINEER', 'Independent Engineer', 3, 'Capable of delivering complex backend features independently with solid testing and security.', 5, 8),
(gen_random_uuid(), 'ADVANCED_ENGINEER', 'Advanced Engineer', 4, 'Demonstrates strong technical capabilities across architecture, performance, and system design.', 8, 15);

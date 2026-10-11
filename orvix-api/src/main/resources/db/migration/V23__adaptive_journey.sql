-- V23__adaptive_journey.sql
-- Adaptive Engineering Journey (Vertical Slice 27)
-- Tables: experience_scenarios, experience_scenario_competencies,
--         experience_scenario_prerequisites, recommendation_history,
--         recommendation_feedback

-- ============================================================
-- 1. Experience Scenario Catalog
-- ============================================================
CREATE TABLE experience_scenarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(100) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    type VARCHAR(50) NOT NULL,
    industry VARCHAR(50),
    complexity VARCHAR(50) NOT NULL DEFAULT 'FOUNDATION',
    context TEXT NOT NULL,
    why_explanation TEXT NOT NULL,
    company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_exp_scenarios_type ON experience_scenarios(type);
CREATE INDEX idx_exp_scenarios_complexity ON experience_scenarios(complexity);
CREATE INDEX idx_exp_scenarios_industry ON experience_scenarios(industry);

-- ============================================================
-- 2. Competencies developed by each scenario
-- ============================================================
CREATE TABLE experience_scenario_competencies (
    scenario_id UUID NOT NULL REFERENCES experience_scenarios(id) ON DELETE CASCADE,
    competency_key VARCHAR(100) NOT NULL REFERENCES competencies(key),
    PRIMARY KEY (scenario_id, competency_key)
);

-- ============================================================
-- 3. Prerequisites for a scenario (minimum competency level required)
-- ============================================================
CREATE TABLE experience_scenario_prerequisites (
    scenario_id UUID NOT NULL REFERENCES experience_scenarios(id) ON DELETE CASCADE,
    competency_key VARCHAR(100) NOT NULL REFERENCES competencies(key),
    min_level VARCHAR(50) NOT NULL DEFAULT 'INTRODUCED',
    PRIMARY KEY (scenario_id, competency_key)
);

-- ============================================================
-- 4. Recommendation History (per-user log)
-- ============================================================
CREATE TABLE recommendation_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scenario_id UUID NOT NULL REFERENCES experience_scenarios(id),
    reason TEXT NOT NULL,
    competency_focus VARCHAR(100),
    status VARCHAR(50) NOT NULL DEFAULT 'PENDING',
    recommended_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    acted_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_rec_history_user ON recommendation_history(user_id);
CREATE INDEX idx_rec_history_status ON recommendation_history(user_id, status);

-- ============================================================
-- 5. Recommendation Feedback (lightweight signal)
-- ============================================================
CREATE TABLE recommendation_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recommendation_id UUID NOT NULL REFERENCES recommendation_history(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    signal VARCHAR(50) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_rec_feedback_rec ON recommendation_feedback(recommendation_id);

-- ============================================================
-- 6. SEED: Experience Scenario Catalog
-- ============================================================

-- Scenario 1: Payment API Implementation (FOUNDATION — no prereqs)
INSERT INTO experience_scenarios (slug, title, type, industry, complexity, context, why_explanation, company_id)
VALUES (
    'payment-api-implementation',
    'Payment API Implementation',
    'CODING',
    'FINTECH',
    'FOUNDATION',
    'PayFlow needs a new payment initiation endpoint. Your task is to design and implement POST /v2/payments with idempotency support, proper validation, structured error responses, and integration tests. The endpoint must handle duplicate requests safely and return meaningful HTTP status codes.',
    'You have limited evidence in API design and database engineering. This experience will challenge your ability to design a clean API contract, handle idempotency, and write integration tests.',
    (SELECT id FROM companies WHERE name = 'PayFlow' LIMIT 1)
);

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'API_DESIGN' FROM experience_scenarios WHERE slug = 'payment-api-implementation';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'DATABASE_ENGINEERING' FROM experience_scenarios WHERE slug = 'payment-api-implementation';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'TESTING' FROM experience_scenarios WHERE slug = 'payment-api-implementation';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'ERROR_HANDLING' FROM experience_scenarios WHERE slug = 'payment-api-implementation';

-- Scenario 2: Payment Provider Resilience Incident (DEVELOPING — needs API_DESIGN:INTRODUCED)
INSERT INTO experience_scenarios (slug, title, type, industry, complexity, context, why_explanation, company_id)
VALUES (
    'payment-provider-resilience',
    'Payment Provider Resilience Incident',
    'INCIDENT',
    'FINTECH',
    'DEVELOPING',
    'At 14:37 UTC, PayFlow''s payment processing rate dropped by 43%. On-call alerts are firing. Stripe''s API is returning 503s intermittently. Your charge service has no circuit breaker, no retry logic, and errors are surfacing as generic 500s to merchants. Diagnose, stabilize, and prevent recurrence.',
    'You have demonstrated implementation skills. This incident will challenge your debugging ability under pressure and your understanding of reliability patterns — circuit breakers, retries, and structured error handling.',
    (SELECT id FROM companies WHERE name = 'PayFlow' LIMIT 1)
);

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'DEBUGGING' FROM experience_scenarios WHERE slug = 'payment-provider-resilience';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'ERROR_HANDLING' FROM experience_scenarios WHERE slug = 'payment-provider-resilience';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'OBSERVABILITY' FROM experience_scenarios WHERE slug = 'payment-provider-resilience';

INSERT INTO experience_scenario_prerequisites (scenario_id, competency_key, min_level)
SELECT id, 'API_DESIGN', 'INTRODUCED' FROM experience_scenarios WHERE slug = 'payment-provider-resilience';

-- Scenario 3: Query Performance Investigation (DEVELOPING — needs DATABASE_ENGINEERING:INTRODUCED)
INSERT INTO experience_scenarios (slug, title, type, industry, complexity, context, why_explanation, company_id)
VALUES (
    'query-performance-investigation',
    'Query Performance Investigation',
    'DEBUGGING',
    'FINTECH',
    'DEVELOPING',
    'PayFlow''s settlement report endpoint has degraded from 120ms to 4.2 seconds over the past month. Transaction volume grew 3×. You have access to slow query logs and EXPLAIN ANALYZE output. Identify the root cause and deliver a fix that restores sub-500ms performance without changing the report API contract.',
    'Your database engineering evidence is limited. This experience will directly challenge your understanding of query planning, index design, and performance trade-offs under load.',
    (SELECT id FROM companies WHERE name = 'PayFlow' LIMIT 1)
);

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'PERFORMANCE' FROM experience_scenarios WHERE slug = 'query-performance-investigation';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'DATABASE_ENGINEERING' FROM experience_scenarios WHERE slug = 'query-performance-investigation';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'DEBUGGING' FROM experience_scenarios WHERE slug = 'query-performance-investigation';

INSERT INTO experience_scenario_prerequisites (scenario_id, competency_key, min_level)
SELECT id, 'DATABASE_ENGINEERING', 'INTRODUCED' FROM experience_scenarios WHERE slug = 'query-performance-investigation';

-- Scenario 4: Auth & Authorization Hardening (DEVELOPING — needs API_DESIGN:INTRODUCED)
INSERT INTO experience_scenarios (slug, title, type, industry, complexity, context, why_explanation, company_id)
VALUES (
    'auth-authorization-hardening',
    'Auth & Authorization Hardening',
    'CODING',
    'FINTECH',
    'DEVELOPING',
    'A penetration test has revealed that several PayFlow API endpoints are missing authorization checks. An authenticated merchant can retrieve another merchant''s transaction history by manipulating the user_id query parameter. You must audit the affected endpoints, add row-level authorization, and write regression tests that prove the vulnerability is closed.',
    'Your security evidence is limited. This challenge tests your understanding of authorization boundaries, safe data access patterns, and security regression testing.',
    (SELECT id FROM companies WHERE name = 'PayFlow' LIMIT 1)
);

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'SECURITY' FROM experience_scenarios WHERE slug = 'auth-authorization-hardening';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'TESTING' FROM experience_scenarios WHERE slug = 'auth-authorization-hardening';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'ERROR_HANDLING' FROM experience_scenarios WHERE slug = 'auth-authorization-hardening';

INSERT INTO experience_scenario_prerequisites (scenario_id, competency_key, min_level)
SELECT id, 'API_DESIGN', 'INTRODUCED' FROM experience_scenarios WHERE slug = 'auth-authorization-hardening';

-- Scenario 5: Async Settlement Architecture (ADVANCED — needs API_DESIGN:CAPABLE, DATABASE_ENGINEERING:DEVELOPING)
INSERT INTO experience_scenarios (slug, title, type, industry, complexity, context, why_explanation, company_id)
VALUES (
    'async-settlement-architecture',
    'Async Settlement Architecture',
    'ARCHITECTURE',
    'FINTECH',
    'ADVANCED',
    'PayFlow''s settlement process runs synchronously on the charge request path. At 2,000 TPS this causes 280ms lock wait times. You must design an asynchronous settlement system that decouples charge acceptance from settlement processing, guarantees no duplicate settlements, and maintains financial correctness. Produce an architecture decision record with your rationale.',
    'Your backend and debugging evidence is strong. This challenge moves you into architectural trade-off territory — distributed coordination, idempotency, and consistency across async boundaries.',
    (SELECT id FROM companies WHERE name = 'PayFlow' LIMIT 1)
);

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'DISTRIBUTED_SYSTEMS' FROM experience_scenarios WHERE slug = 'async-settlement-architecture';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'SYSTEM_DESIGN' FROM experience_scenarios WHERE slug = 'async-settlement-architecture';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'DATABASE_ENGINEERING' FROM experience_scenarios WHERE slug = 'async-settlement-architecture';

INSERT INTO experience_scenario_prerequisites (scenario_id, competency_key, min_level)
SELECT id, 'API_DESIGN', 'CAPABLE' FROM experience_scenarios WHERE slug = 'async-settlement-architecture';

INSERT INTO experience_scenario_prerequisites (scenario_id, competency_key, min_level)
SELECT id, 'DATABASE_ENGINEERING', 'DEVELOPING' FROM experience_scenarios WHERE slug = 'async-settlement-architecture';

-- Scenario 6: Cascading Failure Postmortem (DEVELOPING — generic, no prereqs)
INSERT INTO experience_scenarios (slug, title, type, industry, complexity, context, why_explanation)
VALUES (
    'cascading-failure-postmortem',
    'Cascading Failure Postmortem',
    'POSTMORTEM',
    NULL,
    'DEVELOPING',
    'A dependency failure in the notification service caused a cascading outage that took down order processing for 47 minutes. Write a blameless postmortem that identifies the root cause, the contributing factors, the timeline of events, and concrete action items that would prevent recurrence. Be specific — vague action items are not acceptable.',
    'Your observability and communication evidence is limited. A postmortem requires structured technical communication, root-cause analysis, and engineering judgment about what to fix and in what order.'
);

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'OBSERVABILITY' FROM experience_scenarios WHERE slug = 'cascading-failure-postmortem';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'ENGINEERING_COMMUNICATION' FROM experience_scenarios WHERE slug = 'cascading-failure-postmortem';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'DEBUGGING' FROM experience_scenarios WHERE slug = 'cascading-failure-postmortem';

-- Scenario 7: Technical Debt Negotiation (LEADERSHIP — needs ENGINEERING_COMMUNICATION:CAPABLE)
INSERT INTO experience_scenarios (slug, title, type, industry, complexity, context, why_explanation)
VALUES (
    'technical-debt-negotiation',
    'Technical Debt Negotiation',
    'LEADERSHIP',
    NULL,
    'LEADERSHIP',
    'The payments team is carrying three months of deferred technical debt. A critical authentication module hasn''t been refactored and a new microservice extracted from it. Your Product Manager wants to ship two new features next sprint. You must make the technical case for addressing the debt first, communicate the risk, and propose a plan that balances delivery with engineering quality.',
    'Your demonstrated strengths are technical. This challenge tests your ability to communicate engineering trade-offs to non-technical stakeholders and exercise engineering judgment under business pressure.'
);

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'ENGINEERING_COMMUNICATION' FROM experience_scenarios WHERE slug = 'technical-debt-negotiation';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'MAINTAINABILITY' FROM experience_scenarios WHERE slug = 'technical-debt-negotiation';

INSERT INTO experience_scenario_prerequisites (scenario_id, competency_key, min_level)
SELECT id, 'ENGINEERING_COMMUNICATION', 'CAPABLE' FROM experience_scenarios WHERE slug = 'technical-debt-negotiation';

-- Scenario 8: Service Reliability Investigation (ADVANCED — needs ERROR_HANDLING:DEVELOPING)
INSERT INTO experience_scenarios (slug, title, type, industry, complexity, context, why_explanation)
VALUES (
    'service-reliability-investigation',
    'Service Reliability Investigation',
    'INCIDENT',
    NULL,
    'ADVANCED',
    'Your platform''s SLA is 99.9% uptime. Over the last 30 days, actual uptime is 98.7%. Error budgets are exhausted. You must investigate the three highest-impact incidents, identify systemic reliability gaps, and produce an engineering reliability plan. The plan must cover monitoring gaps, retry/circuit-breaker patterns, and runbook improvements.',
    'Your implementation evidence is developing. This experience challenges your understanding of systemic reliability — how individual error-handling decisions aggregate into platform-level SLA outcomes.'
);

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'ERROR_HANDLING' FROM experience_scenarios WHERE slug = 'service-reliability-investigation';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'DISTRIBUTED_SYSTEMS' FROM experience_scenarios WHERE slug = 'service-reliability-investigation';

INSERT INTO experience_scenario_competencies (scenario_id, competency_key)
SELECT id, 'OBSERVABILITY' FROM experience_scenarios WHERE slug = 'service-reliability-investigation';

INSERT INTO experience_scenario_prerequisites (scenario_id, competency_key, min_level)
SELECT id, 'ERROR_HANDLING', 'DEVELOPING' FROM experience_scenarios WHERE slug = 'service-reliability-investigation';

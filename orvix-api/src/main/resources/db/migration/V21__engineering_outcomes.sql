-- ============================================================
-- V21: Engineering Outcomes & Consequence Tracking
-- ============================================================

-- Outcome scenarios define the deterministic simulation for each decision scenario
-- Hidden from front-end: expected_outcomes is server-only
CREATE TABLE outcome_scenarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    decision_scenario_id UUID NOT NULL REFERENCES decision_scenarios(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    implementation_description TEXT NOT NULL,
    -- JSON: array of { metric, unit, beforeValue, afterValue, expectedDirection, outcomeType, outcomeState }
    expected_outcomes TEXT NOT NULL,
    -- JSON: secondary effects that materialize even when primary outcome is good
    secondary_effects TEXT,
    -- Overall state: POSITIVE | NEGATIVE | MIXED | NEUTRAL
    overall_state VARCHAR(30) NOT NULL DEFAULT 'MIXED',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- The engineer's outcome instance — created when an accepted ADR has a linked outcome scenario
CREATE TABLE engineering_outcomes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    decision_id UUID NOT NULL REFERENCES architecture_decisions(id) ON DELETE CASCADE,
    outcome_scenario_id UUID NOT NULL REFERENCES outcome_scenarios(id) ON DELETE CASCADE,
    company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
    team_id UUID REFERENCES teams(id) ON DELETE SET NULL,

    -- Status
    status VARCHAR(40) NOT NULL DEFAULT 'PENDING',
    -- PENDING | AVAILABLE | REFLECTING | COMPLETE

    -- Simulated metrics revealed to engineer
    -- JSON: array of { metric, unit, beforeValue, afterValue, expectedDirection, observedState }
    observed_metrics TEXT,
    overall_state VARCHAR(30),       -- POSITIVE | NEGATIVE | MIXED | NEUTRAL | UNKNOWN

    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    revealed_at TIMESTAMP WITH TIME ZONE,
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE UNIQUE INDEX idx_outcome_user_decision ON engineering_outcomes(user_id, decision_id);

-- Engineer's structured reflection on the outcome
CREATE TABLE outcome_reflections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    outcome_id UUID NOT NULL REFERENCES engineering_outcomes(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,

    what_went_as_expected TEXT NOT NULL,
    what_surprised_you TEXT NOT NULL,
    wrong_assumption TEXT NOT NULL,
    underestimated_trade_off TEXT NOT NULL,
    would_decide_same VARCHAR(10) NOT NULL,  -- YES | NO | PARTIALLY
    what_would_change TEXT NOT NULL,

    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- SEED: Outcome Scenarios (one per decision scenario)
-- ============================================================

-- 1. Scaling Transaction Processing → Async Settlement Queue
INSERT INTO outcome_scenarios (
    decision_scenario_id, title, implementation_description,
    expected_outcomes, secondary_effects, overall_state
)
SELECT
    ds.id,
    'Async Settlement Queue Implementation',
    'The Payment Service now accepts charge requests and immediately queues settlement events to Redis Streams. A dedicated Settlement Worker processes events asynchronously, updating the ledger. Idempotency keys are stored in Redis for 24 hours.',
    '[
        {"metric":"API P95 Latency","unit":"ms","beforeValue":"480","afterValue":"172","expectedDirection":"LOWER","outcomeType":"PERFORMANCE","observedState":"SUCCESS"},
        {"metric":"Peak Throughput","unit":"req/s","beforeValue":"2000","afterValue":"8400","expectedDirection":"HIGHER","outcomeType":"SCALABILITY","observedState":"SUCCESS"},
        {"metric":"Database CPU (peak)","unit":"%","beforeValue":"82","afterValue":"38","expectedDirection":"LOWER","outcomeType":"PERFORMANCE","observedState":"SUCCESS"},
        {"metric":"Monthly Infrastructure Cost","unit":"USD","beforeValue":"1200","afterValue":"1580","expectedDirection":"HIGHER","outcomeType":"COST","observedState":"EXPECTED"}
    ]',
    '[
        {"title":"Eventual consistency in settlement","description":"Charge acceptance is no longer atomically linked to settlement. There is a 200-800ms window where funds are accepted but not yet settled. This required a new reconciliation job to detect gaps.","state":"NEGATIVE"},
        {"title":"Operational complexity increased","description":"The Settlement Worker requires monitoring, dead-letter queue management, and manual replay tooling. Three operational runbooks were added. On-call burden increased noticeably in the first 30 days.","state":"NEGATIVE"},
        {"title":"Redis became a critical dependency","description":"Redis is now in the charge-acceptance critical path. The team added Redis Sentinel but an HA failure would block all payments. This was not fully anticipated in the original risk assessment.","state":"NEGATIVE"}
    ]',
    'MIXED'
FROM decision_scenarios ds
WHERE ds.title = 'Scaling Transaction Processing'
LIMIT 1;

-- 2. Fraud Detection Latency vs Accuracy
INSERT INTO outcome_scenarios (
    decision_scenario_id, title, implementation_description,
    expected_outcomes, secondary_effects, overall_state
)
SELECT
    ds.id,
    'Tiered Risk Scoring Rollout',
    'Low-risk transactions (below $50, known merchant, returning customer) are processed through the fast rule engine. Medium and high-risk transactions go through the ML inference service. A circuit breaker falls back to rules if inference p99 exceeds 400ms.',
    '[
        {"metric":"Charge API P95 Latency","unit":"ms","beforeValue":"320","afterValue":"345","expectedDirection":"SAME","outcomeType":"PERFORMANCE","observedState":"EXPECTED"},
        {"metric":"Fraud Loss Rate","unit":"% of GMV","beforeValue":"0.18","afterValue":"0.11","expectedDirection":"LOWER","outcomeType":"RELIABILITY","observedState":"SUCCESS"},
        {"metric":"False Positive Rate","unit":"%","beforeValue":"0.4","afterValue":"1.2","expectedDirection":"LOWER","outcomeType":"RELIABILITY","observedState":"NEGATIVE"}
    ]',
    '[
        {"title":"False positive rate higher than projected","description":"The ML model''s 1.8% false positive rate from offline testing manifested as 1.2% in production — better than expected for ML tier, but 3× the rule-based rate. Customer complaint volume rose 40% in the first week.","state":"NEGATIVE"},
        {"title":"Circuit breaker triggered unexpectedly","description":"During a traffic spike on day 12, the inference service exceeded 400ms p99 and the circuit breaker activated. All transactions fell back to rule-based scoring, bypassing ML. This went unnoticed for 6 hours.","state":"NEGATIVE"},
        {"title":"Fraud savings exceeded projection","description":"The $340k/quarter saving estimate was based on 35% fraud reduction. Actual observed reduction was 39% due to the ML model performing better on production distribution. Savings tracking was not set up, so this was only discovered 60 days later.","state":"POSITIVE"}
    ]',
    'MIXED'
FROM decision_scenarios ds
WHERE ds.title = 'Fraud Detection Latency vs. Accuracy Trade-Off'
LIMIT 1;

-- 3. Build or Buy Search
INSERT INTO outcome_scenarios (
    decision_scenario_id, title, implementation_description,
    expected_outcomes, secondary_effects, overall_state
)
SELECT
    ds.id,
    'Algolia Managed Search Integration',
    'Search indexing is now handled by Algolia. The content service publishes index updates on create/update/delete. The customer portal search API proxies to Algolia with result caching. Full-text, faceted filtering, and typo tolerance are enabled.',
    '[
        {"metric":"Search P95 Latency","unit":"ms","beforeValue":"4200","afterValue":"48","expectedDirection":"LOWER","outcomeType":"PERFORMANCE","observedState":"SUCCESS"},
        {"metric":"Customer Search Satisfaction Score","unit":"/5","beforeValue":"2.1","afterValue":"4.3","expectedDirection":"HIGHER","outcomeType":"DEVELOPER_EXPERIENCE","observedState":"SUCCESS"},
        {"metric":"Time to Launch","unit":"days","beforeValue":"120","afterValue":"14","expectedDirection":"LOWER","outcomeType":"DEVELOPER_EXPERIENCE","observedState":"SUCCESS"},
        {"metric":"Monthly Search Cost","unit":"USD","beforeValue":"0","afterValue":"2800","expectedDirection":"HIGHER","outcomeType":"COST","observedState":"EXPECTED"}
    ]',
    '[
        {"title":"Vendor lock-in is real","description":"After 6 months, the team attempted to evaluate Typesense as a lower-cost alternative. Migration was estimated at 3 months of engineering work due to Algolia-specific query patterns embedded in the codebase. The SaaS dependency was deeper than anticipated.","state":"NEGATIVE"},
        {"title":"Index consistency lag discovered under load","description":"During a high-traffic content publish event, Algolia indexing lagged by up to 90 seconds. Users saw stale search results immediately after content was published. This required an engineering mitigation (cache invalidation on publish).","state":"NEGATIVE"},
        {"title":"Engineering velocity improved noticeably","description":"The team shipped two follow-on search features (saved searches, suggestions) in the month following launch. These would not have been possible if engineers were managing Elasticsearch cluster operations.","state":"POSITIVE"}
    ]',
    'MIXED'
FROM decision_scenarios ds
WHERE ds.title = 'Should We Build or Buy the Search Infrastructure?'
LIMIT 1;

-- 4. Pre-launch Reliability Decision
INSERT INTO outcome_scenarios (
    decision_scenario_id, title, implementation_description,
    expected_outcomes, secondary_effects, overall_state
)
SELECT
    ds.id,
    'Ship with Circuit Breaker and Enhanced Monitoring',
    'The team shipped on schedule. A circuit breaker was added to the email provider integration with a 5-second timeout. If three consecutive calls fail, the circuit opens and orders are accepted but confirmation emails are queued for retry. A CloudWatch alarm fires if the retry queue grows above 50 items.',
    '[
        {"metric":"Launch Date","unit":"days delayed","beforeValue":"0","afterValue":"0","expectedDirection":"SAME","outcomeType":"DEVELOPER_EXPERIENCE","observedState":"SUCCESS"},
        {"metric":"Orders Lost to Email Failure","unit":"count","beforeValue":"0","afterValue":"23","expectedDirection":"LOWER","outcomeType":"RELIABILITY","observedState":"NEGATIVE"},
        {"metric":"Customer Complaint Rate","unit":"per 1000 orders","beforeValue":"0","afterValue":"1.2","expectedDirection":"LOWER","outcomeType":"RELIABILITY","observedState":"NEGATIVE"}
    ]',
    '[
        {"title":"Email provider had an outage on day 4","description":"At 11:42am on day 4 of launch, the email provider was unavailable for 7 minutes. The circuit breaker opened correctly. 23 orders had confirmation emails delayed by up to 40 minutes. 7 customers contacted support. The retry queue cleared within 45 minutes.","state":"MIXED"},
        {"title":"The circuit breaker was not tested before launch","description":"The circuit breaker logic was added in a 4-hour window before the code freeze. No integration test exercised the circuit-open scenario. The monitoring alarm threshold was set incorrectly and did not fire during the outage.","state":"NEGATIVE"},
        {"title":"The reliability debt was paid quickly","description":"Following the outage, the team implemented the full dead-letter queue in a single sprint. Had they done it before launch, the day-4 incident would not have occurred. The cost of shipping without it was modest but visible.","state":"MIXED"}
    ]',
    'MIXED'
FROM decision_scenarios ds
WHERE ds.title = 'You Have Two Weeks Before Launch. A Reliability Issue Has Been Found.'
LIMIT 1;

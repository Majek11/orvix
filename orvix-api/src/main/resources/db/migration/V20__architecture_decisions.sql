-- ============================================================
-- V20: Engineering Leadership & Architecture Decision Records
-- ============================================================

-- Decision Scenarios (seeded per company, company-neutral variants for global access)
CREATE TABLE decision_scenarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    category VARCHAR(80) NOT NULL,              -- ARCHITECTURE, LEADERSHIP, TRADE_OFF, RELIABILITY, SECURITY
    business_context TEXT NOT NULL,
    engineering_context TEXT NOT NULL,
    problem TEXT NOT NULL,
    current_architecture TEXT,
    constraints TEXT NOT NULL,
    available_evidence TEXT,
    decision_options TEXT,                       -- JSON array of named options for hint/inspiration
    affected_systems TEXT,
    relevant_competencies TEXT,
    difficulty VARCHAR(30) NOT NULL DEFAULT 'INTERMEDIATE',  -- JUNIOR, INTERMEDIATE, SENIOR, PRINCIPAL
    industry VARCHAR(80),                        -- FINTECH, E_COMMERCE, HEALTHTECH, STREAMING
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- The primary ADR entity — one per engineer per scenario
CREATE TABLE architecture_decisions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scenario_id UUID NOT NULL REFERENCES decision_scenarios(id) ON DELETE CASCADE,
    company_id UUID REFERENCES companies(id) ON DELETE SET NULL,
    team_id UUID REFERENCES teams(id) ON DELETE SET NULL,

    title VARCHAR(255) NOT NULL,
    context TEXT NOT NULL,
    problem TEXT NOT NULL,

    -- The engineer's decision
    decision TEXT NOT NULL,
    rationale TEXT NOT NULL,
    trade_offs TEXT,
    risks TEXT,
    consequences TEXT,

    -- Status lifecycle
    status VARCHAR(40) NOT NULL DEFAULT 'PROPOSED',
    -- PROPOSED | UNDER_REVIEW | ACCEPTED | REJECTED | SUPERSEDED

    -- Supersession
    superseded_by UUID REFERENCES architecture_decisions(id) ON DELETE SET NULL,

    -- ADR number (auto-assigned per team/company)
    adr_number INT,

    submitted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP WITH TIME ZONE
);

CREATE UNIQUE INDEX idx_adr_team_number ON architecture_decisions(team_id, adr_number) WHERE team_id IS NOT NULL;

-- Alternatives considered in the ADR
CREATE TABLE decision_alternatives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    decision_id UUID NOT NULL REFERENCES architecture_decisions(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    pros TEXT,
    cons TEXT,
    reason_rejected TEXT,
    sort_order INT NOT NULL DEFAULT 0
);

-- Supporting evidence the engineer cites
CREATE TABLE decision_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    decision_id UUID NOT NULL REFERENCES architecture_decisions(id) ON DELETE CASCADE,
    label VARCHAR(255) NOT NULL,
    value TEXT NOT NULL,
    unit VARCHAR(80),
    sort_order INT NOT NULL DEFAULT 0
);

-- Peer review of an ADR
CREATE TABLE decision_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    decision_id UUID NOT NULL REFERENCES architecture_decisions(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    outcome VARCHAR(40) NOT NULL DEFAULT 'QUESTION',
    -- QUESTION | CONCERN | APPROVED | CLARIFICATION_REQUESTED | REJECTED
    comment TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- SEED: Decision Scenarios across industries
-- ============================================================

-- PayFlow FinTech Scenarios
INSERT INTO decision_scenarios (
    company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry
) SELECT
    c.id,
    'Scaling Transaction Processing',
    'ARCHITECTURE',
    'PayFlow processes $2M in transactions daily. Transaction volume has grown 8× in 18 months following Series B. The engineering team is being asked to support 15,000 TPS before the end of Q3.',
    'The current system is a synchronous REST API that writes directly to PostgreSQL. Each charge request acquires a row-level lock on the customer account to prevent double-charges. The lock contention is now causing timeouts at peak load.',
    'Transaction processing P95 latency is 480ms against a target of <200ms. Database CPU is running at 82% during peak hours. Connection pool exhaustion occurs at 2,000 concurrent users.',
    'API Gateway → Payment Service → PostgreSQL (primary) → PostgreSQL (read replica)',
    'Financial correctness is non-negotiable. No duplicate charges are acceptable under any circumstance. Maximum additional infrastructure budget is $800/month. Existing API contracts cannot change. PCI-DSS compliance must be maintained.',
    'Current TPS: 2,000 peak. Projected TPS: 15,000 peak. P95 latency: 480ms. Target P95: <200ms. DB CPU: 82%. Connection pool: 50 connections, 94% utilised. Average transaction write: 12ms. Lock wait time: 280ms avg.',
    '[{"id":"vertical","label":"Scale PostgreSQL vertically","summary":"Upgrade to a larger RDS instance"},{"id":"queue","label":"Introduce async settlement queue","summary":"Decouple charge acceptance from settlement processing"},{"id":"shard","label":"Shard PostgreSQL by customer_id","summary":"Horizontal partitioning across multiple databases"},{"id":"cache","label":"Introduce Redis idempotency layer","summary":"Cache idempotency keys in Redis to offload DB locking"}]',
    'Payment Service, Settlement Worker, Ledger, Fraud Detection',
    'SYSTEM_DESIGN,ARCHITECTURE,TRADE_OFF_REASONING,RELIABILITY',
    'SENIOR',
    'FINTECH'
FROM companies c WHERE c.name = 'PayFlow';

INSERT INTO decision_scenarios (
    company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry
) SELECT
    c.id,
    'Fraud Detection Latency vs. Accuracy Trade-Off',
    'TRADE_OFF',
    'The fraud team has built a new ML model that reduces fraudulent transactions by 35%. However, the model''s inference latency is 180ms, which would bring average charge latency to 650ms — far above SLA.',
    'The current fraud check is a synchronous rule-based system (8ms). The new ML model runs on a separate inference service. Model accuracy on held-out data: 94.3% (vs. 71.2% for rules). False positive rate: 1.8% (blocks legitimate customers).',
    'Should fraud detection become asynchronous to preserve latency, or should we accept the synchronous latency cost in exchange for significantly better fraud accuracy?',
    'API → Payment Service → Rule Engine (sync) → PostgreSQL',
    'Customer SLA: charge confirmation <500ms. Fraud losses must not increase. False positives erode customer trust. Inference service must not become a single point of failure. Rolling back model changes must be possible within 10 minutes.',
    'Current fraud loss rate: 0.18% of GMV. Projected saving with ML: $340k/quarter. False positive blocks: 1.8%. Sync latency added: 180ms. Async processing delay: up to 90 seconds for settlement. Inference service p99: 310ms.',
    '[{"id":"sync","label":"Keep fraud detection synchronous","summary":"Accept higher latency for maximum accuracy"},{"id":"async","label":"Move fraud to async post-processing","summary":"Accept charges immediately, flag and reverse if fraudulent"},{"id":"shadow","label":"Run models in shadow mode first","summary":"Validate ML model in production without affecting customers"},{"id":"tiered","label":"Tiered risk scoring","summary":"Use rules for low-risk, ML for medium/high-risk transactions"}]',
    'Payment Service, Fraud Detection Service, Settlement Worker, Notification Service',
    'TRADE_OFF_REASONING,TECHNICAL_JUDGMENT,RELIABILITY,SYSTEM_DESIGN',
    'SENIOR',
    'FINTECH'
FROM companies c WHERE c.name = 'PayFlow';

-- Global scenarios (no company_id)
INSERT INTO decision_scenarios (
    company_id, title, category, business_context, engineering_context, problem,
    current_architecture, constraints, available_evidence, decision_options,
    affected_systems, relevant_competencies, difficulty, industry
) VALUES (
    NULL,
    'Should We Build or Buy the Search Infrastructure?',
    'LEADERSHIP',
    'The product team wants full-text search across 50M documents within 6 months. Two engineers estimate building an Elasticsearch cluster would take 4 months. A managed SaaS provider (Algolia) would be operational in 2 weeks at $2,400/month.',
    'The team currently has no search engineers. Elasticsearch requires dedicated operational expertise. The managed SaaS option has API limits and vendor lock-in concerns. One senior engineer objects to the SaaS cost.',
    'You have two weeks before the product feature is promised to a key enterprise customer. There are no search engineers on the team. Do you build or buy — and how do you defend this decision to your CTO?',
    'Monolith → PostgreSQL full-text search (LIKE queries, poor performance)',
    'Feature must launch within 6 months. Team headcount is frozen. No new infrastructure engineers can be hired. Technical debt must be documented. Cost ceiling: $3,000/month for new infrastructure.',
    'Current search p95: 4.2 seconds. Customer satisfaction score on search: 2.1/5. Elasticsearch operational effort estimate: 40 engineer-days ongoing. Algolia monthly cost at projected volume: $2,400. Build estimate: 4 months, 2 engineers. Migration risk from SaaS if chosen: 6-9 months.',
    '[{"id":"buy","label":"Adopt Algolia managed search","summary":"Fast time-to-market, predictable cost, no ops overhead"},{"id":"build","label":"Self-host Elasticsearch","summary":"Full control, no vendor dependency, higher ops cost"},{"id":"opensearch","label":"AWS OpenSearch managed","summary":"Middle ground — managed but open-source compatible"}]',
    'Search API, Content Service, Customer Portal',
    'TECHNICAL_JUDGMENT,COMMUNICATION,TRADE_OFF_REASONING',
    'INTERMEDIATE',
    NULL
),
(
    NULL,
    'You Have Two Weeks Before Launch. A Reliability Issue Has Been Found.',
    'LEADERSHIP',
    'The team has been building a new checkout flow for three months. Launch is in 14 days. A senior engineer has identified that the order confirmation service has no retry logic and will silently drop confirmations if the email provider is unavailable.',
    'The email provider had three outages in the past 90 days, each lasting 2–8 minutes. Silent drops would result in customers not receiving confirmation of their purchases. Customer support escalations from missed confirmations averaged 180 per incident historically.',
    'Do you delay the launch to implement a proper retry queue and dead letter mechanism, or do you ship the feature and address reliability afterward? You must justify your decision to the CTO and Head of Product.',
    'Checkout Service → Order Service → Email Provider (direct HTTP call)',
    'Launch cannot move beyond 14 days without financial penalties. The retry queue implementation is estimated at 3 engineer-days. The team has 7 active engineers. Product manager insists the feature is strategically critical.',
    'Historical email provider uptime: 99.2% (3 outages/90 days). Average outage duration: 5 minutes. Estimated silent drops per outage at projected volume: 400 orders. Customer support cost per escalation: $12. Retry queue implementation estimate: 3 days. Risk of silent drops at launch: ~3% probability in first 30 days.',
    '[{"id":"delay","label":"Delay launch to implement retry queue","summary":"Ensure reliability before exposure to customers"},{"id":"ship","label":"Ship now, fix after launch","summary":"Accept known risk to meet business deadline"},{"id":"circuit","label":"Ship with circuit breaker and monitoring","summary":"Add minimal guard and launch with enhanced observability"}]',
    'Order Service, Email Provider, Customer Support Queue',
    'TECHNICAL_JUDGMENT,COMMUNICATION,RELIABILITY,TRADE_OFF_REASONING',
    'SENIOR',
    NULL
),
(
    NULL,
    'Inventory Reservation: Synchronous Locks vs. Event-Driven Consistency',
    'ARCHITECTURE',
    'An e-commerce platform is experiencing cart abandonment due to inventory overselling. Customers add items that appear available but fail at checkout when the reservation confirms the item has been sold. Conversion rate dropped 3.2% last quarter.',
    'The current system checks inventory at add-to-cart time using a read query. No reservation is held. Multiple users can add the same last item. The checkout service does a final inventory check but races between services.',
    'Should we introduce synchronous distributed inventory locks at add-to-cart time, or move to an event-driven reservation model with eventual consistency?',
    'Cart Service (reads inventory count) → Checkout Service → Inventory Service → PostgreSQL',
    'Inventory accuracy: overselling is unacceptable for physical goods. Cart hold TTL must be enforced (items cannot be held indefinitely). Service coupling must remain manageable. Additional infrastructure: limited. System must handle Black Friday 40× traffic spikes.',
    'Oversell rate: 0.8% of completed checkouts. Add-to-cart→checkout conversion: 31%. Cart abandonment from failed reservations: 12% of checkout failures. Current inventory service p99: 45ms. Expected traffic multiplier on peak days: 40×.',
    '[{"id":"optimistic","label":"Optimistic locking at checkout","summary":"Lock only at payment time, compensate if oversold"},{"id":"reservation","label":"Event-driven reservation with TTL","summary":"Emit ReservationRequested event, hold stock for 15 minutes"},{"id":"sync_lock","label":"Synchronous distributed lock at add-to-cart","summary":"Use Redis SETNX to hold stock immediately"},{"id":"saga","label":"Saga pattern across cart and inventory","summary":"Choreograph reservation via domain events"}]',
    'Cart Service, Inventory Service, Checkout Service, Notification Service',
    'SYSTEM_DESIGN,ARCHITECTURE,TRADE_OFF_REASONING,RELIABILITY',
    'SENIOR',
    'E_COMMERCE'
),
(
    NULL,
    'Recommendation Engine: Batch vs. Real-Time Computation',
    'ARCHITECTURE',
    'A streaming platform''s recommendation algorithm runs as a nightly batch job. Product analytics show that 67% of user sessions start within the first 4 hours after a new release. The batch job runs at 2am and recommendations go stale within 6 hours of major releases.',
    'Current batch job: Apache Spark, 90-minute run time, outputs to Redis. Real-time alternative would require Kafka + Flink streaming pipeline. The ML team estimates real-time model adaptation at 3-4 months of engineering effort.',
    'Should recommendation computation become real-time to capture engagement spikes around new releases, or is a more frequent batch computation sufficient?',
    'Recommendation Job (nightly Spark) → Redis → Recommendation API → User Sessions',
    'Engineering team size: 4 ML engineers, 2 platform engineers. Real-time pipeline budget: $1,200/month additional infrastructure. Recommendation accuracy must not degrade. System must handle 200k concurrent users during release events. Current serving latency must remain <50ms.',
    'Nightly batch duration: 90 minutes. Post-release engagement window: 0-4 hours (67% of sessions). Recommendation stale rate after major release: 6 hours. Real-time pipeline estimated cost: $1,200/month. Click-through rate with fresh vs. stale recommendations: 8.3% vs. 4.1%. Engineering estimate for real-time: 3-4 months.',
    '[{"id":"hourly_batch","label":"Increase batch frequency to hourly","summary":"Run batch every 60 minutes for near-real-time freshness"},{"id":"streaming","label":"Full real-time Kafka+Flink pipeline","summary":"Stream user interactions and update recommendations continuously"},{"id":"hybrid","label":"Hybrid: streaming for trending, batch for personalised","summary":"Combine approaches based on recommendation type"},{"id":"release_trigger","label":"Release-triggered batch recomputation","summary":"Trigger batch on content publish events"}]',
    'Recommendation Service, Content Catalogue, User Profile Service, Serving API',
    'SYSTEM_DESIGN,ARCHITECTURE,TRADE_OFF_REASONING',
    'INTERMEDIATE',
    'STREAMING'
);

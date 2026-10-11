-- ============================================================
-- V17: Company Engineering World
-- ============================================================

-- Enrich companies table
ALTER TABLE companies
    ADD COLUMN IF NOT EXISTS mission TEXT,
    ADD COLUMN IF NOT EXISTS engineering_culture TEXT,
    ADD COLUMN IF NOT EXISTS technical_philosophy TEXT;

-- Enrich products table
ALTER TABLE products
    ADD COLUMN IF NOT EXISTS business_purpose TEXT,
    ADD COLUMN IF NOT EXISTS target_users TEXT,
    ADD COLUMN IF NOT EXISTS technical_context TEXT,
    ADD COLUMN IF NOT EXISTS architecture_overview TEXT;

-- Enrich teams table
ALTER TABLE teams
    ADD COLUMN IF NOT EXISTS responsibilities TEXT,
    ADD COLUMN IF NOT EXISTS current_initiative TEXT;

-- Initiatives: multi-sprint goals belonging to a team/company
CREATE TABLE engineering_initiatives (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    team_id UUID REFERENCES teams(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Engineering constraints: rules engineers must follow
CREATE TABLE engineering_constraints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE CASCADE,
    constraint_text TEXT NOT NULL,
    severity VARCHAR(50) NOT NULL DEFAULT 'REQUIRED',
    sort_order INTEGER NOT NULL DEFAULT 0
);

-- Architecture components per product
CREATE TABLE architecture_components (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    component_type VARCHAR(100) NOT NULL,
    description TEXT,
    technology VARCHAR(255),
    sort_order INTEGER NOT NULL DEFAULT 0
);

-- Relationships between architecture components
CREATE TABLE architecture_relationships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    from_component_id UUID NOT NULL REFERENCES architecture_components(id) ON DELETE CASCADE,
    to_component_id UUID NOT NULL REFERENCES architecture_components(id) ON DELETE CASCADE,
    relationship_type VARCHAR(100) NOT NULL DEFAULT 'CALLS',
    label VARCHAR(255)
);

-- Historical company events
CREATE TABLE company_history_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    event_date VARCHAR(50),
    sort_order INTEGER NOT NULL DEFAULT 0
);

-- ============================================================
-- SEED: PayFlow (FinTech)
-- ============================================================
UPDATE companies SET
    mission = 'Make money movement as reliable and invisible as electricity.',
    engineering_culture = 'We treat payment reliability as a first-class engineering discipline. We own our incidents, publish postmortems, and measure success by uptime and zero duplicate charges.',
    technical_philosophy = 'Correctness before performance. Idempotency is non-negotiable. Every external call must be retried with backoff. Distributed consistency is hard — we document every tradeoff.'
WHERE id = '00000000-0000-0000-0000-000000000001';

UPDATE products SET
    business_purpose = 'Process payments for online merchants with guaranteed delivery, zero duplicates, and sub-200ms response times.',
    target_users = 'Merchant engineering teams integrating payment acceptance into their platforms.',
    technical_context = 'High-throughput Java/Spring Boot service communicating with multiple banking partners over synchronous HTTP. Backed by PostgreSQL with Redis for distributed locking.',
    architecture_overview = 'API Gateway → Payment Service → Transaction Service → PostgreSQL. Redis for idempotency keys. Kafka for async event publishing. External banking providers via HTTP.'
WHERE id = '40000000-0000-0000-0000-000000000001';

UPDATE teams SET
    responsibilities = 'Core payment processing, transaction state machine, provider integrations, idempotency layer, payment failure handling.',
    current_initiative = 'Payment Reliability'
WHERE id = '10000000-0000-0000-0000-000000000001';

UPDATE teams SET
    responsibilities = 'User authentication, KYC verification, OAuth, session management, API key issuance.',
    current_initiative = 'Zero-Trust Identity'
WHERE id = '10000000-0000-0000-0000-000000000002';

UPDATE teams SET
    responsibilities = 'Webhook delivery, merchant notification emails, async event processing, Kafka consumer reliability.',
    current_initiative = 'Reliable Webhook Delivery'
WHERE id = '10000000-0000-0000-0000-000000000003';

-- PayFlow Initiatives
INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('11000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001',
 'Payment Reliability',
 'A four-sprint initiative to make PayFlow''s core payment processing resilient to network failures, provider timeouts, and concurrent duplicate requests. Covers idempotency, retry logic, state reconciliation, and failure observability.',
 'ACTIVE');

INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('11000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002',
 'Zero-Trust Identity',
 'Migrate from session-based auth to short-lived JWT tokens with refresh rotation. Introduce per-merchant API key scoping.',
 'ACTIVE');

-- PayFlow Constraints
INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('00000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'All payment mutation endpoints must accept an Idempotency-Key header and guarantee at-most-once execution.', 'REQUIRED', 1),
('00000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'Customer card data must never appear in logs, metrics, or traces.', 'REQUIRED', 2),
('00000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'Banking provider calls must use exponential backoff with a maximum of 3 retries.', 'REQUIRED', 3),
('00000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'API responses must remain backward compatible. No field removals without a deprecation period.', 'REQUIRED', 4),
('00000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'Transactions must not remain in PENDING state for more than 15 minutes without a reconciliation attempt.', 'REQUIRED', 5);

-- PayFlow Architecture Components
INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('ac100001-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'API Gateway', 'GATEWAY', 'Rate limiting, auth validation, routing', 'Spring Cloud Gateway', 1),
('ac100001-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', 'Payment Service', 'SERVICE', 'Accepts charge/refund requests, validates idempotency keys', 'Java 21 / Spring Boot 3', 2),
('ac100001-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000001', 'Transaction Service', 'SERVICE', 'Manages transaction state machine, persists records', 'Java 21 / Spring Boot 3', 3),
('ac100001-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000001', 'Notification Service', 'SERVICE', 'Publishes webhook events to merchants', 'Java 21 / Spring Boot 3', 4),
('ac100001-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000001', 'PostgreSQL', 'DATABASE', 'Primary transaction and merchant data store', 'PostgreSQL 15', 5),
('ac100001-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000001', 'Redis', 'CACHE', 'Idempotency key storage and distributed locks', 'Redis 7', 6),
('ac100001-0000-0000-0000-000000000007', '40000000-0000-0000-0000-000000000001', 'Kafka', 'MESSAGE_BROKER', 'Async event streaming for payment events', 'Apache Kafka', 7),
('ac100001-0000-0000-0000-000000000008', '40000000-0000-0000-0000-000000000001', 'Banking Providers', 'EXTERNAL', 'Stripe, Adyen, and internal banking rails via HTTP', 'HTTP / REST', 8);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('ac100001-0000-0000-0000-000000000001', 'ac100001-0000-0000-0000-000000000002', 'CALLS', 'routes request'),
('ac100001-0000-0000-0000-000000000002', 'ac100001-0000-0000-0000-000000000006', 'READS_WRITES', 'idempotency check'),
('ac100001-0000-0000-0000-000000000002', 'ac100001-0000-0000-0000-000000000003', 'CALLS', 'creates transaction'),
('ac100001-0000-0000-0000-000000000003', 'ac100001-0000-0000-0000-000000000005', 'READS_WRITES', 'persists state'),
('ac100001-0000-0000-0000-000000000003', 'ac100001-0000-0000-0000-000000000008', 'CALLS', 'charges provider'),
('ac100001-0000-0000-0000-000000000003', 'ac100001-0000-0000-0000-000000000007', 'PUBLISHES', 'payment event'),
('ac100001-0000-0000-0000-000000000007', 'ac100001-0000-0000-0000-000000000004', 'CONSUMES', 'delivers webhook');

-- PayFlow History
INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('00000000-0000-0000-0000-000000000001', 'Monolith to Services Migration', 'PayFlow decomposed its original Rails monolith into focused Java microservices. The Payment and Transaction services were the first to be extracted.', '2021', 1),
('00000000-0000-0000-0000-000000000001', 'Duplicate Payment Incident', 'A network retry storm caused 4,200 duplicate charges during a 6-hour outage. This directly led to the mandatory Idempotency-Key protocol across all mutation endpoints.', '2022', 2),
('00000000-0000-0000-0000-000000000001', 'Provider X Removal', 'Banking Partner X was removed after three separate outages within 60 days. Taught us to design for provider failure from day one.', '2023', 3),
('00000000-0000-0000-0000-000000000001', 'Async Notification Migration', 'Notification delivery was moved from synchronous HTTP calls inside the payment path to async Kafka consumers, eliminating a major source of payment latency.', '2024', 4);

-- ============================================================
-- SEED: StreamBox (Media/Streaming)
-- ============================================================
UPDATE companies SET
    mission = 'Deliver any stream, anywhere, at any scale, without buffering.',
    engineering_culture = 'We build for 99.99% uptime. Every engineer on-calls. We measure buffering ratio and start latency as engineering KPIs, not just product metrics.',
    technical_philosophy = 'Distributed by default. Fail locally, recover globally. Latency is a feature. Cache aggressively, but cache correctly. Data consistency can be eventual — stream quality cannot.'
WHERE id = '00000000-0000-0000-0000-000000000002';

UPDATE products SET
    business_purpose = 'Route billions of streaming video requests globally with sub-50ms latency and automatic regional failover.',
    target_users = 'Consumer streaming viewers and enterprise broadcasting partners with SLA guarantees.',
    technical_context = 'Go-based CDN routing layer managing thousands of edge nodes. Uses in-memory node health registries with regional fallback logic. External monitoring via Prometheus.',
    architecture_overview = 'Client → Edge Router → Regional Registry → CDN Node Pool → Origin. Health checks via sidecar. Fallback chains between US-East, US-West, EU-West.'
WHERE id = '40000000-0000-0000-0000-000000000002';

UPDATE teams SET
    responsibilities = 'Global traffic routing decisions, edge node health management, regional failover logic, routing latency optimization.',
    current_initiative = 'Regional Routing Resilience'
WHERE id = '10000000-0000-0000-0000-000000000004';

INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('21000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000004',
 'Regional Routing Resilience',
 'Three-sprint initiative to harden the CDN routing layer against regional failures. Covers fallback routing, circuit breakers on node health checks, and cross-region latency budgets.',
 'ACTIVE');

INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('00000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', 'Routing decisions must complete within 50ms end-to-end including all fallback logic.', 'REQUIRED', 1),
('00000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', 'Circular regional fallbacks must be prevented. Use request TTL to detect routing loops.', 'REQUIRED', 2),
('00000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', 'Node health data must never be more than 5 seconds stale. Refresh on every routing decision.', 'REQUIRED', 3),
('00000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', 'SLA: 99.99% uptime for enterprise broadcasting partners. Violations trigger financial penalties.', 'REQUIRED', 4);

INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('ac200001-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', 'Edge Router', 'SERVICE', 'First point of contact. Routes stream requests based on viewer geography and node availability', 'Go / Gin', 1),
('ac200001-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', 'Regional Registry', 'SERVICE', 'Maintains real-time health state of all CDN nodes per region', 'Go', 2),
('ac200001-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000002', 'CDN Node Pool', 'INFRASTRUCTURE', 'Physical and virtual edge nodes serving video segments', 'Nginx / Custom', 3),
('ac200001-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000002', 'Origin Servers', 'INFRASTRUCTURE', 'Source of truth for video content. Only hit on cache miss', 'Custom', 4),
('ac200001-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000002', 'Prometheus', 'MONITORING', 'Routing latency, node health metrics, buffering ratios', 'Prometheus', 5),
('ac200001-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000002', 'Redis', 'CACHE', 'In-memory node health cache with TTL-based expiry', 'Redis 7', 6);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('ac200001-0000-0000-0000-000000000001', 'ac200001-0000-0000-0000-000000000002', 'READS', 'node health query'),
('ac200001-0000-0000-0000-000000000001', 'ac200001-0000-0000-0000-000000000003', 'ROUTES_TO', 'stream request'),
('ac200001-0000-0000-0000-000000000002', 'ac200001-0000-0000-0000-000000000006', 'READS_WRITES', 'health cache'),
('ac200001-0000-0000-0000-000000000003', 'ac200001-0000-0000-0000-000000000004', 'READS', 'cache miss'),
('ac200001-0000-0000-0000-000000000001', 'ac200001-0000-0000-0000-000000000005', 'PUBLISHES', 'routing metrics');

INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('00000000-0000-0000-0000-000000000002', 'EU-West Outage', 'A misconfigured health-check TTL caused the EU-West regional registry to serve stale node data for 90 minutes, dropping 34% of European streams. Led to mandatory TTL validation in all routing code.', '2023', 1),
('00000000-0000-0000-0000-000000000002', 'Circular Routing Bug', 'A routing loop between US-East-1 and US-East-2 amplified a node outage into a 4-hour service degradation. Request TTLs were introduced as the primary safeguard.', '2024', 2);

-- ============================================================
-- SEED: MarketHub (E-commerce)
-- ============================================================
UPDATE companies SET
    mission = 'Connect buyers and sellers across the world without friction, and ensure every transaction completes exactly once.',
    engineering_culture = 'We move fast but we own our mistakes. Flash sale incidents are treated like production fires. Every engineer knows the checkout flow.',
    technical_philosophy = 'Optimistic concurrency where possible, pessimistic where money is involved. API-first design. TypeScript for all customer-facing surfaces. Every endpoint has a load test before shipping.'
WHERE id = '00000000-0000-0000-0000-000000000003';

UPDATE products SET
    business_purpose = 'Handle the full checkout experience from cart to payment confirmation for millions of concurrent users during peak events like flash sales.',
    target_users = 'Buyers purchasing goods during flash sales, standard shopping, and bulk B2B orders.',
    technical_context = 'TypeScript/NestJS API backed by PostgreSQL. Uses Redis for session carts and inventory reservation. Heavy read load requires careful cache invalidation strategy.',
    architecture_overview = 'Client → Checkout API → Cart Service → Inventory Service → Payment Gateway. Redis for cart and reservation cache. PostgreSQL for order persistence.'
WHERE id = '40000000-0000-0000-0000-000000000003';

UPDATE teams SET
    responsibilities = 'Cart management, inventory reservation, checkout flow, order creation, payment gateway integration.',
    current_initiative = 'Inventory Consistency Under Load'
WHERE id = '10000000-0000-0000-0000-000000000005';

INSERT INTO engineering_initiatives (id, company_id, team_id, title, description, status) VALUES
('31000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000005',
 'Inventory Consistency Under Load',
 'Address race conditions in inventory reservation that allow overselling during flash sales. Covers atomic decrements, distributed reservation locks, and 409 conflict handling.',
 'ACTIVE');

INSERT INTO engineering_constraints (company_id, product_id, constraint_text, severity, sort_order) VALUES
('00000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000003', 'Inventory check and decrement must be atomic. Never check then decrement in separate queries.', 'REQUIRED', 1),
('00000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000003', 'Return HTTP 409 Conflict when checkout fails due to insufficient inventory. Never return 500 for stock exhaustion.', 'REQUIRED', 2),
('00000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000003', 'Cart sessions must expire after 30 minutes of inactivity. Never let a stale cart complete checkout.', 'REQUIRED', 3),
('00000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000003', 'All checkout endpoints must be idempotent — duplicate submissions from retrying clients must not create duplicate orders.', 'REQUIRED', 4);

INSERT INTO architecture_components (id, product_id, name, component_type, description, technology, sort_order) VALUES
('ac300001-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000003', 'Checkout API', 'SERVICE', 'Entry point for all checkout operations. Orchestrates cart, inventory, and payment.', 'TypeScript / NestJS', 1),
('ac300001-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000003', 'Cart Service', 'SERVICE', 'Manages shopping cart state, item additions, quantity changes.', 'TypeScript / NestJS', 2),
('ac300001-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000003', 'Inventory Service', 'SERVICE', 'Tracks item availability. Handles atomic reservation and release.', 'TypeScript / NestJS', 3),
('ac300001-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000003', 'Payment Gateway', 'EXTERNAL', 'Processes card charges. Integrated via stripe-node SDK.', 'Stripe API', 4),
('ac300001-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000003', 'PostgreSQL', 'DATABASE', 'Orders, inventory counts, transaction records.', 'PostgreSQL 15', 5),
('ac300001-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000003', 'Redis', 'CACHE', 'Cart sessions and short-lived inventory reservation locks.', 'Redis 7', 6);

INSERT INTO architecture_relationships (from_component_id, to_component_id, relationship_type, label) VALUES
('ac300001-0000-0000-0000-000000000001', 'ac300001-0000-0000-0000-000000000002', 'CALLS', 'read cart'),
('ac300001-0000-0000-0000-000000000001', 'ac300001-0000-0000-0000-000000000003', 'CALLS', 'reserve inventory'),
('ac300001-0000-0000-0000-000000000001', 'ac300001-0000-0000-0000-000000000004', 'CALLS', 'charge payment'),
('ac300001-0000-0000-0000-000000000002', 'ac300001-0000-0000-0000-000000000006', 'READS_WRITES', 'cart session'),
('ac300001-0000-0000-0000-000000000003', 'ac300001-0000-0000-0000-000000000005', 'READS_WRITES', 'atomic decrement'),
('ac300001-0000-0000-0000-000000000003', 'ac300001-0000-0000-0000-000000000006', 'READS_WRITES', 'reservation lock'),
('ac300001-0000-0000-0000-000000000001', 'ac300001-0000-0000-0000-000000000005', 'READS_WRITES', 'persist order');

INSERT INTO company_history_events (company_id, title, description, event_date, sort_order) VALUES
('00000000-0000-0000-0000-000000000003', 'Flash Sale Oversell Incident', 'During a 2023 flash sale, 11,000 units of a limited-edition item were oversold due to non-atomic inventory decrements. 8,000 customers received cancellation emails. Led to the current atomic decrement policy.', '2023', 1),
('00000000-0000-0000-0000-000000000003', 'Cart Service Extraction', 'Cart management was extracted from the monolith checkout service into its own NestJS module with Redis-backed sessions, reducing checkout latency by 40%.', '2024', 2);

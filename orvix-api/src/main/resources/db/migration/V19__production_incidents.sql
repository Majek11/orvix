-- ============================================================
-- V19: Production Incidents & Reliability Engineering Engine
-- ============================================================

CREATE TABLE incident_scenarios (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    incident_type VARCHAR(100) NOT NULL,
    severity VARCHAR(20) NOT NULL,
    symptoms TEXT NOT NULL,
    impact TEXT NOT NULL,
    expected_root_cause TEXT NOT NULL,
    valid_mitigation TEXT NOT NULL,
    permanent_fix_assignment_id UUID REFERENCES work_assignments(id) ON DELETE SET NULL,
    learning_objectives TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE incident_scenario_evidence (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    scenario_id UUID NOT NULL REFERENCES incident_scenarios(id) ON DELETE CASCADE,
    evidence_type VARCHAR(50) NOT NULL,
    title VARCHAR(255) NOT NULL,
    content TEXT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE incidents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    scenario_id UUID NOT NULL REFERENCES incident_scenarios(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'CREATED',
    severity VARCHAR(20) NOT NULL,
    symptoms TEXT NOT NULL,
    impact TEXT NOT NULL,
    identified_root_cause TEXT,
    chosen_mitigation TEXT,
    resolved_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE incident_hypotheses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    statement TEXT NOT NULL,
    evidence_reference TEXT,
    status VARCHAR(50) NOT NULL DEFAULT 'PROPOSED',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE incident_notes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    author_role VARCHAR(100) DEFAULT 'On-Call Engineer',
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE incident_postmortems (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    summary TEXT NOT NULL,
    impact_summary TEXT NOT NULL,
    timeline_summary TEXT NOT NULL,
    root_cause_summary TEXT NOT NULL,
    mitigation_summary TEXT NOT NULL,
    follow_up_actions TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================
-- SEED INCIDENT SCENARIOS & EVIDENCE
-- ============================================================

-- Scenario 1: PayFlow - Payment Provider Timeouts (SEV-2)
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives
) VALUES (
    '80000000-0000-0000-0000-000000000001',
    '00000000-0000-0000-0000-000000000001',
    '40000000-0000-0000-0000-000000000001',
    'INCIDENT #402: Payment Provider API Timeouts & Elevated Checkout Failures',
    'THIRD_PARTY_FAILURE',
    'SEV_2',
    'Payment processing failure rate spiked to 14.2% over the last 20 minutes.',
    'Merchants using Banking Partner Stripe cannot process payments. Checkout response latency exceeded SLA limit of 200ms.',
    'Release v2.4.1 added a synchronous health check call to Banking Partner Stripe without timeout parameters or backoff retry logic, exhausting server worker threads.',
    'Rollback deployment v2.4.1 or enable fallback provider Adyen in configuration.',
    'a1000000-0000-0000-0000-000000000001',
    'Observability analysis, identifying thread pool exhaustion, distinguishing third-party latency from database bugs, fast mitigation before permanent fix.'
);

-- Scenario 1 Evidence
INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('80000000-0000-0000-0000-000000000001', 'METRICS', 'Payment API Performance Metrics',
'Service: Payment-Service-v2' || chr(10) ||
'Requests: 12,430 req/min' || chr(10) ||
'Error Rate: 14.2% (Baseline: 0.05%)' || chr(10) ||
'Latency P50: 240ms | P95: 3,850ms | P99: 5,100ms' || chr(10) ||
'Active Tomcat Threads: 200 / 200 (100% Utilization)', 1),

('80000000-0000-0000-0000-000000000001', 'LOGS', 'Payment Provider Client Error Log',
'2026-08-30 14:07:12.109 [http-nio-8080-exec-44] ERROR c.o.p.client.StripeClient - Timeout waiting for response from api.stripe.com/v1/charges after 5000ms.' || chr(10) ||
'java.net.SocketTimeoutException: Read timed out' || chr(10) ||
'    at java.net.http/jdk.internal.net.http.ResponseTimer.handle(ResponseTimer.java:68)' || chr(10) ||
'    at c.o.p.client.StripeClient.executeChargeSync(StripeClient.java:94)' || chr(10) ||
'Total occurrences in last 15 mins: 12,431', 2),

('80000000-0000-0000-0000-000000000001', 'DEPLOYMENT_HISTORY', 'Recent Deployments',
'14:03 - Deployment #v2.4.1 (Commit #f8a10b - "Add synchronous provider availability ping before charge dispatch") - DEPLOYED BY CI/CD' || chr(10) ||
'11:30 - Deployment #v2.4.0 (Commit #e91c44 - "Update database connection pool properties") - SUCCESS', 3),

('80000000-0000-0000-0000-000000000001', 'PROVIDER_STATUS', 'External Banking Provider Status',
'Stripe Status: Degradation in US-East-1 API Gateway. Response times elevated from 120ms to 4800ms.' || chr(10) ||
'Adyen Status: 100% Operational (Response time: 95ms).' || chr(10) ||
'Plaid Status: 100% Operational.', 4);


-- Scenario 2: StreamBox - Regional Registry Connection Exhaustion (SEV-1)
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives
) VALUES (
    '80000000-0000-0000-0000-000000000002',
    '00000000-0000-0000-0000-000000000002',
    '40000000-0000-0000-0000-000000000002',
    'INCIDENT #911: US-East Edge Router 503 Cascading Outage',
    'RESOURCE_EXHAUSTION',
    'SEV_1',
    'US-East CDN edge nodes dropping 24% of streaming requests with HTTP 503 Service Unavailable.',
    'StreamBox SLA breached in North America East. 140,000 active stream sessions interrupted.',
    'Configuration update lowered Redis node-health cache TTL from 5s to 0s, causing edge routers to bypass cache and exhaust PostgreSQL database connections under high request volume.',
    'Restore Redis health cache TTL setting to 5 seconds or restart Regional Registry pool.',
    'a1000000-0000-0000-0000-000000000001',
    'Distributed caching dynamics, database connection pool exhaustion, severity management under outage conditions.'
);

-- Scenario 2 Evidence
INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('80000000-0000-0000-0000-000000000002', 'METRICS', 'Edge Router Traffic & Buffer Ratio',
'Edge Router Region: US-East-1' || chr(10) ||
'Active Viewers: 140,290' || chr(10) ||
'HTTP 503 Error Rate: 24.8%' || chr(10) ||
'Buffer Ratio: 18.9% (Normal: <0.4%)' || chr(10) ||
'Redis Cache Hit Rate: 0.0% (Normal: 99.8%)', 1),

('80000000-0000-0000-0000-000000000002', 'DATABASE_INFO', 'PostgreSQL Connection State',
'Database: streambox_regional_registry' || chr(10) ||
'Max Connections Allowed: 100' || chr(10) ||
'Current Active Connections: 100 (100% Full)' || chr(10) ||
'Waiting Queries: 842 client connections queued' || chr(10) ||
'Top Query: SELECT * FROM cdn_nodes WHERE region = $1 AND active = true', 2);


-- Scenario 3: MarketHub - Flash Sale Inventory Race Condition (SEV-2)
INSERT INTO incident_scenarios (
    id, company_id, product_id, title, incident_type, severity, symptoms, impact,
    expected_root_cause, valid_mitigation, permanent_fix_assignment_id, learning_objectives
) VALUES (
    '80000000-0000-0000-0000-000000000003',
    '00000000-0000-0000-0000-000000000003',
    '40000000-0000-0000-0000-000000000003',
    'INCIDENT #308: Negative Inventory & Flash Sale Checkout Failures',
    'DATA_INCONSISTENCY',
    'SEV_2',
    'Stock counts dropped to negative values (-142 units) during flash sale launch.',
    'Over 800 customers paid for out-of-stock items, resulting in failed fulfillment and customer service overload.',
    'Non-atomic ORM read-and-save logic in Checkout Service introduced race conditions across concurrent worker threads.',
    'Enable Redis Lua script atomic reservation lock or pause flash sale item checkouts.',
    'a2000000-0000-0000-0000-000000000002',
    'Race conditions, atomic database transactions vs ORM limitations, business impact of inventory inconsistency.'
);

-- Scenario 3 Evidence
INSERT INTO incident_scenario_evidence (scenario_id, evidence_type, title, content, sort_order) VALUES
('80000000-0000-0000-0000-000000000003', 'METRICS', 'Checkout Error & Inventory Rate',
'Flash Sale Item ID: MK-4892' || chr(10) ||
'Available Stock Count: -142' || chr(10) ||
'HTTP 500 Internal Server Errors: 680' || chr(10) ||
'HTTP 409 Conflict Errors: 0 (Expected: 800+ when sold out)', 1),

('80000000-0000-0000-0000-000000000003', 'LOGS', 'Checkout Service Concurrent Exception Log',
'2026-08-30 09:16:44.201 [worker-12] ERROR c.m.c.service.InventoryService - Race condition detected! Item MK-4892 stock was 1 when checked, but negative during persist.' || chr(10) ||
'2026-08-30 09:16:44.202 [worker-04] ERROR c.m.c.service.InventoryService - Stock count updated to -142.', 2);

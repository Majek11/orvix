CREATE TABLE company_enrollments (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    enrolled_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id)
);

-- Seed StreamBox (Media Platform)
INSERT INTO companies (id, name, industry, description) 
VALUES ('00000000-0000-0000-0000-000000000002', 'StreamBox', 'Media Platform', 'Global video streaming platform serving millions of concurrent viewers.');

-- Seed MarketHub (E-commerce)
INSERT INTO companies (id, name, industry, description) 
VALUES ('00000000-0000-0000-0000-000000000003', 'MarketHub', 'E-commerce', 'The world''s largest decentralized marketplace.');

-- StreamBox Infrastructure
INSERT INTO products (id, company_id, name, description) VALUES ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000002', 'StreamBox Video Delivery Network', 'Core video delivery services.');
INSERT INTO repositories (id, product_id, name, language, framework) VALUES ('50000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', 'streambox-cdn-router', 'Go', 'Gin');
INSERT INTO teams (id, company_id, name, description) VALUES ('10000000-0000-0000-0000-000000000004', '00000000-0000-0000-0000-000000000002', 'CDN Routing Team', 'Manages global traffic routing for video streams.');
INSERT INTO sprints (id, team_id, title, goal, start_date, end_date, status) VALUES ('20000000-0000-0000-0000-000000000004', '10000000-0000-0000-0000-000000000004', 'Sprint 42', 'Optimize routing latency across US-East nodes.', CURRENT_DATE, CURRENT_DATE + 14, 'ACTIVE');

-- StreamBox Tasks
INSERT INTO tasks (id, sprint_id, title, description, priority, difficulty, status, repository_id, problem_statement, technical_context, acceptance_criteria, engineering_notes) 
VALUES (
    '30000000-0000-0000-0000-000000000010', '20000000-0000-0000-0000-000000000004', 'Implement Regional Fallback Routing', 'Add fallback logic for regional outages.', 'HIGH', 'HARD', 'AVAILABLE', '50000000-0000-0000-0000-000000000002',
    'When US-East-1 nodes go offline, the CDN router drops connections instead of failing over to US-East-2.',
    'The routing layer relies on a local in-memory cache of healthy nodes. We need to implement a fallback mechanism that checks neighboring regions when local nodes are exhausted.',
    '1. If local nodes = 0, route to nearest active region. 2. Do not introduce more than 50ms routing overhead.',
    'Careful with circular fallbacks. Ensure you keep a TTL on the original request context.'
);

-- MarketHub Infrastructure
INSERT INTO products (id, company_id, name, description) VALUES ('40000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000003', 'MarketHub Checkout', 'Global checkout platform.');
INSERT INTO repositories (id, product_id, name, language, framework) VALUES ('50000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000003', 'markethub-checkout-api', 'TypeScript', 'NestJS');
INSERT INTO teams (id, company_id, name, description) VALUES ('10000000-0000-0000-0000-000000000005', '00000000-0000-0000-0000-000000000003', 'Checkout Experience Team', 'Owns the cart and checkout pipeline.');
INSERT INTO sprints (id, team_id, title, goal, start_date, end_date, status) VALUES ('20000000-0000-0000-0000-000000000005', '10000000-0000-0000-0000-000000000005', 'Sprint 90', 'Prevent race conditions in inventory reservation.', CURRENT_DATE, CURRENT_DATE + 14, 'ACTIVE');

-- MarketHub Tasks
INSERT INTO tasks (id, sprint_id, title, description, priority, difficulty, status, repository_id, problem_statement, technical_context, acceptance_criteria, engineering_notes) 
VALUES (
    '30000000-0000-0000-0000-000000000020', '20000000-0000-0000-0000-000000000005', 'Fix Inventory Race Condition', 'Users can buy out-of-stock items under high load.', 'CRITICAL', 'HARD', 'AVAILABLE', '50000000-0000-0000-0000-000000000003',
    'During flash sales, multiple users checkout simultaneously, causing inventory to drop below zero.',
    'Inventory is checked and decremented in two separate steps without database row locks, leading to classic race conditions.',
    '1. Combine check and decrement into a single atomic transaction or use SELECT FOR UPDATE. 2. Return 409 Conflict if out of stock during checkout.',
    'Consider using a Redis Lua script for faster distributed inventory decrements before hitting the database.'
);

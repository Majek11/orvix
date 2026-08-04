CREATE TABLE work_categories (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL UNIQUE,
    display_name VARCHAR(255) NOT NULL,
    description TEXT
);

CREATE TABLE work_assignments (
    id UUID PRIMARY KEY,
    category_id UUID NOT NULL REFERENCES work_categories(id),
    sprint_id UUID NOT NULL REFERENCES sprints(id),
    repository_id UUID NOT NULL REFERENCES repositories(id),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    business_context TEXT NOT NULL,
    engineering_context TEXT NOT NULL,
    requirements TEXT NOT NULL,
    estimated_minutes INTEGER NOT NULL,
    difficulty VARCHAR(50) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'AVAILABLE',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE acceptance_criteria (
    id UUID PRIMARY KEY,
    work_assignment_id UUID NOT NULL REFERENCES work_assignments(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    enforcement_type VARCHAR(50) NOT NULL,
    sort_order INTEGER NOT NULL
);

CREATE TABLE engineering_notes (
    id UUID PRIMARY KEY,
    work_assignment_id UUID NOT NULL REFERENCES work_assignments(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    author_role VARCHAR(100),
    sort_order INTEGER NOT NULL
);

CREATE TABLE completion_requirements (
    id UUID PRIMARY KEY,
    work_assignment_id UUID NOT NULL REFERENCES work_assignments(id) ON DELETE CASCADE,
    requirement_type VARCHAR(50) NOT NULL,
    description TEXT NOT NULL
);

ALTER TABLE engineer_assignments ADD COLUMN work_assignment_id UUID REFERENCES work_assignments(id);
ALTER TABLE engineer_assignments ALTER COLUMN task_id DROP NOT NULL;

-- Seed Work Categories
INSERT INTO work_categories (id, name, display_name, description) VALUES
('c0000000-0000-0000-0000-000000000001', 'IMPLEMENTATION', 'Implementation Work', 'Building new features and core services.'),
('c0000000-0000-0000-0000-000000000002', 'PRODUCTION_INCIDENT', 'Production Incident', 'Investigating and resolving active production issues.'),
('c0000000-0000-0000-0000-000000000003', 'ARCHITECTURE', 'Architecture Task', 'System design, APIs, and infrastructure planning.'),
('c0000000-0000-0000-0000-000000000004', 'BUG_FIX', 'Bug Fix', 'Resolving system defects and unexpected behaviors.'),
('c0000000-0000-0000-0000-000000000005', 'REFACTORING', 'Refactoring', 'Improving system maintainability and performance.');

-- Seed a Production Incident Work Assignment for StreamBox
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status) VALUES
('a1000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000004', '50000000-0000-0000-0000-000000000002',
'Incident #241: Regional Fallback Routing Failure',
'US-East-1 CDN nodes are dropping connections instead of failing over to US-East-2 during peak load.',
'When CDN nodes fail, viewers experience buffering and dropped streams. StreamBox promises 99.99% uptime, but our current failure rate in US-East is at 12%, directly violating our SLA with enterprise broadcasting partners.',
'The routing layer relies on a local in-memory cache of healthy nodes. Currently, when local nodes are exhausted, it throws a 503 rather than querying the regional fallback registry.',
'- Implement cross-region query fallback.' || chr(10) || '- Ensure fallback latency does not exceed 50ms.' || chr(10) || '- Avoid circular routing loops.',
60, 'HARD', 'AVAILABLE');

INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), 'a1000000-0000-0000-0000-000000000001', 'If local nodes = 0, route to the nearest active region.', 'MANUAL', 1),
(gen_random_uuid(), 'a1000000-0000-0000-0000-000000000001', 'Do not introduce more than 50ms routing overhead.', 'MANUAL', 2),
(gen_random_uuid(), 'a1000000-0000-0000-0000-000000000001', 'Implement TTL to prevent circular regional fallbacks.', 'MANUAL', 3);

INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), 'a1000000-0000-0000-0000-000000000001', 'Careful with circular fallbacks. Ensure you keep a TTL on the original request context.', 'Staff Engineer', 1),
(gen_random_uuid(), 'a1000000-0000-0000-0000-000000000001', 'Check the RegionalRegistry interface in the core/routing package, you can hook into that.', 'Senior Engineer', 2);

INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), 'a1000000-0000-0000-0000-000000000001', 'PULL_REQUEST', 'Submit a Pull Request targeting the main branch.'),
(gen_random_uuid(), 'a1000000-0000-0000-0000-000000000001', 'TESTS_PASSING', 'Ensure all unit tests and fallback integration tests pass.');


-- Seed a Refactoring Work Assignment for MarketHub
INSERT INTO work_assignments (id, category_id, sprint_id, repository_id, title, description, business_context, engineering_context, requirements, estimated_minutes, difficulty, status) VALUES
('a2000000-0000-0000-0000-000000000002', 'c0000000-0000-0000-0000-000000000005', '20000000-0000-0000-0000-000000000005', '50000000-0000-0000-0000-000000000003',
'Resolve Inventory Race Conditions',
'Users can buy out-of-stock items under high load due to non-atomic decrements.',
'During flash sales, negative inventory leads to unfulfilled orders, customer service nightmares, and significant revenue refunds.',
'Inventory is checked and decremented in two separate steps without database row locks. We need to implement an atomic transaction or Redis Lua script to handle distributed decrements.',
'- Combine check and decrement into a single atomic operation.' || chr(10) || '- Return 409 Conflict if out of stock.',
90, 'HARD', 'AVAILABLE');

INSERT INTO acceptance_criteria (id, work_assignment_id, description, enforcement_type, sort_order) VALUES
(gen_random_uuid(), 'a2000000-0000-0000-0000-000000000002', 'Atomic decrement implemented via Postgres SELECT FOR UPDATE or Redis Lua.', 'MANUAL', 1),
(gen_random_uuid(), 'a2000000-0000-0000-0000-000000000002', 'Return HTTP 409 Conflict when inventory drops below 0 during checkout.', 'MANUAL', 2);

INSERT INTO engineering_notes (id, work_assignment_id, content, author_role, sort_order) VALUES
(gen_random_uuid(), 'a2000000-0000-0000-0000-000000000002', 'If you use Redis, make sure you write a test for the Lua script isolation.', 'Principal Engineer', 1);

INSERT INTO completion_requirements (id, work_assignment_id, requirement_type, description) VALUES
(gen_random_uuid(), 'a2000000-0000-0000-0000-000000000002', 'PULL_REQUEST', 'Submit a Pull Request with atomic fixes.'),
(gen_random_uuid(), 'a2000000-0000-0000-0000-000000000002', 'ARCHITECTURE_REVIEW', 'Explain the tradeoffs of Redis vs Postgres for this flow in the PR description.');

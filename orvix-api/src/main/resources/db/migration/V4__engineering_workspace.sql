CREATE TABLE products (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT
);

CREATE TABLE repositories (
    id UUID PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    language VARCHAR(100),
    framework VARCHAR(100)
);

ALTER TABLE tasks 
ADD COLUMN repository_id UUID REFERENCES repositories(id) ON DELETE SET NULL,
ADD COLUMN problem_statement TEXT,
ADD COLUMN technical_context TEXT,
ADD COLUMN acceptance_criteria TEXT,
ADD COLUMN engineering_notes TEXT;

-- Seed Data for PayFlow Engineering Workspace
INSERT INTO products (id, company_id, name, description)
VALUES ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'PayFlow Core API', 'The central API processing millions of transactions globally.');

INSERT INTO repositories (id, product_id, name, language, framework)
VALUES ('50000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'payflow-transactions-service', 'Java 21', 'Spring Boot 3');

-- Update TASK-241 with Workspace Details
UPDATE tasks 
SET repository_id = '50000000-0000-0000-0000-000000000001',
    problem_statement = 'Merchants are reporting duplicate charges when their point-of-sale systems experience network drops and retry the same checkout request.',
    technical_context = 'The /api/v1/charge endpoint currently inserts a new record into the transactions table on every request. It does not inspect the incoming Idempotency-Key header.',
    acceptance_criteria = '1. Requests with a previously seen Idempotency-Key within 24 hours return the original response without double charging. 2. Concurrent identical requests must not create race conditions.',
    engineering_notes = 'Look into Redis for distributed locking before inserting into Postgres. Be careful about lock timeouts since external banking API calls can take up to 10 seconds.'
WHERE id = '30000000-0000-0000-0000-000000000001';

-- Update TASK-242 with Workspace Details
UPDATE tasks 
SET repository_id = '50000000-0000-0000-0000-000000000001',
    problem_statement = 'Transactions that get interrupted midway (e.g. server crash) are stuck in a PENDING state indefinitely, locking up merchant funds.',
    technical_context = 'We rely on synchronous HTTP calls to banking partners. If the JVM dies while waiting, the DB transaction rolls back but the logical state remains PENDING.',
    acceptance_criteria = '1. Build a reconciliation cron job that sweeps PENDING transactions older than 15 minutes. 2. Query the banking partner API to verify true status. 3. Update local DB safely.',
    engineering_notes = 'Avoid scanning the whole transactions table. You probably need a partial index on status = ''PENDING''.'
WHERE id = '30000000-0000-0000-0000-000000000002';

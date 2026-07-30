CREATE TABLE companies (
    id UUID PRIMARY KEY,
    name VARCHAR(255) NOT NULL,
    description TEXT,
    industry VARCHAR(100),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE teams (
    id UUID PRIMARY KEY,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
    name VARCHAR(255) NOT NULL,
    description TEXT
);

CREATE TABLE sprints (
    id UUID PRIMARY KEY,
    team_id UUID NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    goal TEXT,
    status VARCHAR(50) NOT NULL,
    start_date TIMESTAMP,
    end_date TIMESTAMP
);

CREATE TABLE tasks (
    id UUID PRIMARY KEY,
    sprint_id UUID NOT NULL REFERENCES sprints(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    priority VARCHAR(50),
    difficulty VARCHAR(50),
    status VARCHAR(50) NOT NULL
);

CREATE TABLE engineer_assignments (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL,
    assigned_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, task_id)
);

-- Seed Data for PayFlow
INSERT INTO companies (id, name, description, industry)
VALUES ('00000000-0000-0000-0000-000000000001', 'PayFlow', 'Global payment processing infrastructure', 'FinTech');

INSERT INTO teams (id, company_id, name, description)
VALUES 
('10000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-000000000001', 'Payments Infrastructure Team', 'Core transaction engine'),
('10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-000000000001', 'Identity Team', 'User authentication and KYC'),
('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-000000000001', 'Notification Team', 'Webhooks and messaging');

INSERT INTO sprints (id, team_id, title, goal, status, start_date, end_date)
VALUES ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'Payment Reliability Sprint #14', 'Improve payment reliability', 'ACTIVE', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + INTERVAL '14 days');

INSERT INTO tasks (id, sprint_id, title, description, priority, difficulty, status)
VALUES 
('30000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'TASK-241: Implement Idempotency Protection', 'Ensure payment API handles duplicate requests gracefully.', 'HIGH', 'Intermediate', 'AVAILABLE'),
('30000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'TASK-242: Improve Transaction State Handling', 'Fix bug where interrupted transactions stay in PENDING state indefinitely.', 'MEDIUM', 'Advanced', 'AVAILABLE'),
('30000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000001', 'TASK-243: Add Payment Failure Observability', 'Add structured logging and metrics for declined transactions.', 'LOW', 'Beginner', 'AVAILABLE');

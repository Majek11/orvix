-- V14__github_integration.sql
-- Database schema for Orvix GitHub Engineering Workflow (Vertical Slice 16)

-- 1. GitHub Account Connections
CREATE TABLE github_connections (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    github_user_id BIGINT NOT NULL,
    github_username VARCHAR(255) NOT NULL,
    avatar_url TEXT,
    profile_url TEXT,
    access_token TEXT NOT NULL,
    scope VARCHAR(255),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_github_connections_user_id ON github_connections(user_id);
CREATE INDEX idx_github_connections_username ON github_connections(github_username);

-- 2. GitHub Repositories (cached / connected repos)
CREATE TABLE github_repositories (
    id UUID PRIMARY KEY,
    connection_id UUID NOT NULL REFERENCES github_connections(id) ON DELETE CASCADE,
    github_repo_id BIGINT NOT NULL,
    name VARCHAR(255) NOT NULL,
    full_name VARCHAR(255) NOT NULL,
    owner VARCHAR(255) NOT NULL,
    default_branch VARCHAR(255) NOT NULL DEFAULT 'main',
    is_private BOOLEAN NOT NULL DEFAULT FALSE,
    html_url TEXT NOT NULL,
    last_activity_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_github_repos_connection ON github_repositories(connection_id);
CREATE INDEX idx_github_repos_full_name ON github_repositories(full_name);

-- 3. Work Repository Links (connects an engineer's assignment to a GitHub repository)
CREATE TABLE work_repository_links (
    id UUID PRIMARY KEY,
    assignment_id UUID NOT NULL UNIQUE REFERENCES engineer_assignments(id) ON DELETE CASCADE,
    github_repository_id UUID NOT NULL REFERENCES github_repositories(id) ON DELETE CASCADE,
    work_state VARCHAR(50) NOT NULL DEFAULT 'ASSIGNED',
    recommended_branch VARCHAR(255) NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_work_repo_links_assignment ON work_repository_links(assignment_id);

-- 4. GitHub Pull Requests
CREATE TABLE github_pull_requests (
    id UUID PRIMARY KEY,
    work_repository_link_id UUID NOT NULL REFERENCES work_repository_links(id) ON DELETE CASCADE,
    github_pr_id BIGINT NOT NULL,
    pr_number INT NOT NULL,
    title VARCHAR(512) NOT NULL,
    description TEXT,
    html_url TEXT NOT NULL,
    source_branch VARCHAR(255) NOT NULL,
    target_branch VARCHAR(255) NOT NULL,
    author_username VARCHAR(255) NOT NULL,
    status VARCHAR(50) NOT NULL DEFAULT 'OPEN',
    github_created_at TIMESTAMP WITH TIME ZONE,
    github_updated_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_github_prs_link ON github_pull_requests(work_repository_link_id);
CREATE INDEX idx_github_prs_author ON github_pull_requests(author_username);

-- 5. Processed Webhook Deliveries (for idempotency)
CREATE TABLE processed_webhooks (
    id UUID PRIMARY KEY,
    delivery_id VARCHAR(255) NOT NULL UNIQUE,
    event_type VARCHAR(100) NOT NULL,
    processed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_processed_webhooks_delivery ON processed_webhooks(delivery_id);

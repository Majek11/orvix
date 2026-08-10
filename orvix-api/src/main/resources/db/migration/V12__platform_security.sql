-- V12__platform_security.sql

-- 1. Add roles to users
ALTER TABLE users ADD COLUMN role VARCHAR(50) NOT NULL DEFAULT 'ENGINEER';
ALTER TABLE users ADD COLUMN version INTEGER NOT NULL DEFAULT 0;

-- 2. Create refresh_tokens table
CREATE TABLE refresh_tokens (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(512) NOT NULL UNIQUE,
    expires_at TIMESTAMP NOT NULL,
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- Index for fast token lookups
CREATE INDEX idx_refresh_tokens_token ON refresh_tokens(token);
CREATE INDEX idx_refresh_tokens_user_id ON refresh_tokens(user_id);

-- 3. Create audit_logs table
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    event VARCHAR(255) NOT NULL,
    ip_address VARCHAR(45),
    user_agent TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_audit_logs_user_id ON audit_logs(user_id);
CREATE INDEX idx_audit_logs_event ON audit_logs(event);

-- 4. Database Optimizations (Indexes)
CREATE INDEX idx_submissions_user_id ON submissions(user_id);
CREATE INDEX idx_submissions_experience_id ON submissions(experience_id);
CREATE INDEX idx_reviews_submission_id ON reviews(submission_id);
CREATE INDEX idx_reviews_reviewer_id ON reviews(reviewer_id);
CREATE INDEX idx_timeline_events_user_id ON timeline_events(user_id);

-- 5. Add version columns for optimistic locking on core entities
ALTER TABLE submissions ADD COLUMN version INTEGER NOT NULL DEFAULT 0;
ALTER TABLE reviews ADD COLUMN version INTEGER NOT NULL DEFAULT 0;

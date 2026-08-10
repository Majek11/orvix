-- V11__first_engineer_validation.sql

CREATE TABLE product_analytics_events (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_type VARCHAR(100) NOT NULL,
    metadata JSONB,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE experience_feedback (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    work_id UUID NOT NULL REFERENCES work_assignments(id) ON DELETE CASCADE,
    difficulty SMALLINT NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
    realism SMALLINT NOT NULL CHECK (realism BETWEEN 1 AND 5),
    clarity SMALLINT NOT NULL CHECK (clarity BETWEEN 1 AND 5),
    notes TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, work_id)
);

CREATE TABLE journey_milestones (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    milestone VARCHAR(100) NOT NULL,
    resource_id UUID, -- Optional reference to the related entity (e.g. company_id, work_id)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, milestone)
);

CREATE INDEX idx_analytics_user ON product_analytics_events(user_id);
CREATE INDEX idx_analytics_event_type ON product_analytics_events(event_type);
CREATE INDEX idx_journey_user ON journey_milestones(user_id);
